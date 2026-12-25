import { act, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Arc } from "./arc/arc.js";
import { Chord } from "./chord/chord.js";
import { Dendrogram } from "./dendrogram/dendrogram.js";
import { Flowchart } from "./flowchart/flowchart.js";
import { Funnel } from "./funnel/funnel.js";
import { Gantt } from "./gantt/gantt.js";
import { Matrix } from "./matrix/matrix.js";
import { MindMap } from "./mind-map/mind-map.js";
import { OrgChart } from "./org-chart/org-chart.js";
import { Pyramid } from "./pyramid/pyramid.js";
import { Sankey, type SankeyLink } from "./sankey/sankey.js";
import { Sequence } from "./sequence/sequence.js";
import { Sunburst } from "./sunburst/sunburst.js";
import { TimeAxis } from "./time-axis/time-axis.js";
import { TreeMap } from "./tree-map/tree-map.js";
import { Venn } from "./venn/venn.js";

/** Find one element or fail the test. */
function find(root: ParentNode, selector: string): Element {
	const el = root.querySelector(selector);
	if (!el) throw new Error(`No element matches ${selector}`);
	return el;
}

/** All matches as an array. */
function all(root: ParentNode, selector: string): Element[] {
	return Array.from(root.querySelectorAll(selector));
}

/** A numeric attribute. */
function num(el: Element, name: string): number {
	return Number(el.getAttribute(name));
}

/** The x and y of a `translate(x,y)` transform. */
function translate(el: Element): [number, number] {
	const [x = Number.NaN, y = Number.NaN] = (el.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
	return [x, y];
}

/** Left and right edges of the boxes drawn by OrgChart and Flowchart nodes. */
function boxes(root: ParentNode, selector: string): Array<[number, number]> {
	return all(root, selector).map((n) => {
		const [x] = translate(n);
		return [x, x + num(find(n, "rect"), "width")];
	});
}

/** Render and wait for the lazy d3 import. */
async function renderChart(ui: React.ReactElement, selector: string) {
	const view = render(ui);
	await vi.waitFor(() => find(view.container, selector));
	return view;
}

const people = {
	id: "a",
	label: "Ann",
	children: [
		{ id: "b", label: "Bob", children: [{ id: "c", label: "Cat" }] },
		{ id: "d", label: "Dan" },
	],
};

describe("OrgChart regressions", () => {
	const count = (root: ParentNode) => all(root, "[data-hex-org-chart-node]").length;

	it("expands a collapsed branch again and passes the full node", async () => {
		const onNodeClick = vi.fn();
		const { container } = await renderChart(<OrgChart root={people} onNodeClick={onNodeClick} />, "[data-hex-org-chart]");
		const bob = () => screen.getByRole("button", { name: "Bob" });
		expect(bob()).toHaveAttribute("aria-expanded", "true");
		fireEvent.click(bob());
		expect(count(container)).toBe(3);
		expect(bob()).toHaveAttribute("aria-expanded", "false");
		fireEvent.click(bob());
		expect(count(container)).toBe(4);
		expect(onNodeClick).toHaveBeenLastCalledWith(people.children[0]);
	});

	it("keeps branches collapsed when the parent re-renders with an inline root", async () => {
		function Parent() {
			const [, setCount] = React.useState(0);
			return (
				<OrgChart
					root={{ id: "a", label: "A", children: [{ id: "b", label: "B" }] }}
					onNodeClick={() => setCount((n) => n + 1)}
				/>
			);
		}
		const { container } = await renderChart(<Parent />, "[data-hex-org-chart]");
		fireEvent.click(find(container, "[data-hex-org-chart-node]"));
		expect(count(container)).toBe(1);
	});

	it("collapses from the keyboard, and only marks nodes that do something", async () => {
		const { container } = await renderChart(<OrgChart root={people} />, "[data-hex-org-chart]");
		expect(screen.getAllByRole("button")).toHaveLength(2);
		fireEvent.keyDown(screen.getByRole("button", { name: "Bob" }), { key: "Enter" });
		expect(count(container)).toBe(3);
	});

	it("fits five reports side by side", async () => {
		const root = { id: "r", label: "R", children: [1, 2, 3, 4, 5].map((i) => ({ id: `n${i}`, label: `Person ${i}` })) };
		const { container } = await renderChart(<OrgChart root={root} />, "[data-hex-org-chart]");
		const row = boxes(container, '[data-depth="1"]');
		row.slice(1).forEach(([left], i) => expect(left).toBeGreaterThanOrEqual(row[i]?.[1] ?? Number.NaN));
	});

	it("draws avatarUrl", async () => {
		const { container } = await renderChart(
			<OrgChart root={{ id: "r", label: "R", avatarUrl: "/ann.png" }} />,
			"[data-hex-org-chart]",
		);
		expect(find(container, "image")).toHaveAttribute("href", "/ann.png");
	});
});

describe("Sunburst regressions", () => {
	const tree = () => ({
		id: "r",
		label: "Total",
		children: [{ id: "b", label: "Bonds", children: [{ id: "c", label: "Corporate", value: 1 }] }],
	});

	it("stays drilled in when the parent re-renders with an inline root", async () => {
		function Parent() {
			const [, setCount] = React.useState(0);
			return <Sunburst root={tree()} onSegmentClick={() => setCount((n) => n + 1)} />;
		}
		const { container } = await renderChart(<Parent />, "[data-hex-sunburst]");
		fireEvent.click(find(container, "[data-hex-sunburst-segment]"));
		expect(find(container, "[data-hex-sunburst]")).toHaveAttribute("data-focus-id", "b");
	});

	it("drills in and back out from the keyboard without losing focus", async () => {
		const { container } = await renderChart(<Sunburst root={tree()} />, "[data-hex-sunburst]");
		expect(screen.getAllByRole("button")).toHaveLength(1);
		fireEvent.keyDown(screen.getByRole("button", { name: "Bonds: 1" }), { key: "Enter" });
		const back = screen.getByRole("button", { name: "Back to Total" });
		expect(document.activeElement).toBe(back);
		fireEvent.keyDown(back, { key: " " });
		expect(find(container, "[data-hex-sunburst]")).toHaveAttribute("data-focus-id", "r");
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Bonds: 1" }));
	});

	it("keeps the centre inside the first ring of a deep tree", async () => {
		let node: React.ComponentProps<typeof Sunburst>["root"] = { id: "leaf", label: "leaf", value: 1 };
		for (let i = 7; i > 0; i--) node = { id: `n${i}`, label: `n${i}`, children: [node] };
		const { container } = await renderChart(<Sunburst root={node} size={400} />, "[data-hex-sunburst]");
		// 7 levels below... the root ring ends at 200 / 8.
		expect(num(find(container, "[data-hex-sunburst-center] circle"), "r")).toBeLessThanOrEqual(25);
	});
});

describe("Sankey regressions", () => {
	const nodes = ["a", "b"].map((id) => ({ id, label: id }));

	it("shows a message for a cycle instead of taking the page down", async () => {
		render(
			<>
				<p>sibling</p>
				<Sankey nodes={nodes} links={[{ source: "a", target: "b", value: 1 }, { source: "b", target: "a", value: 1 }]} />
			</>,
		);
		expect(await screen.findByRole("alert")).toHaveTextContent("loop");
		expect(screen.getByText("sibling")).toBeInTheDocument();
	});

	it("draws empty data and lone nodes without NaN", async () => {
		const empty = await renderChart(<Sankey nodes={[]} links={[]} />, "[data-hex-sankey]");
		expect(all(empty.container, "[data-hex-sankey-node]")).toHaveLength(0);
		const lone = await renderChart(<Sankey nodes={nodes} links={[]} />, "[data-hex-sankey]");
		expect(all(lone.container, "[data-hex-sankey-node]")).toHaveLength(2);
		expect(lone.container.innerHTML).not.toContain("NaN");
	});

	it("skips links to unknown ids and still reports the right original link", async () => {
		const onLinkHover = vi.fn();
		const good: SankeyLink & { note: string } = { source: "a", target: "b", value: 2, note: "good" };
		const { container } = await renderChart(
			<Sankey nodes={nodes} links={[{ source: "a", target: "zz", value: 1 }, good]} onLinkHover={onLinkHover} />,
			"[data-hex-sankey]",
		);
		expect(all(container, "[data-hex-sankey-link]")).toHaveLength(1);
		fireEvent.mouseEnter(find(container, "[data-hex-sankey-link]"));
		expect(onLinkHover).toHaveBeenCalledWith(good);
	});
});

describe("Chord regressions", () => {
	it.each([
		[480, "Department of Manufacturing and Logistics EU"],
		[200, "Manufacturing"],
	])("fits a long label at size %i", async (size, label) => {
		const { container } = await renderChart(
			<Chord size={size} nodes={[{ id: "a", label }, { id: "b", label: "B" }]} matrix={[[0, 5], [5, 0]]} />,
			"[data-hex-chord]",
		);
		const arc = find(container, "[data-hex-chord-arc]");
		expect(find(arc, "title").textContent).toBe(label);
		expect(find(arc, "text").textContent).toMatch(/…$/);
	});

	it("turns every label the right way up", async () => {
		const nodes = ["N", "NE", "SE", "S", "SW", "NW"].map((id) => ({ id, label: id }));
		const matrix = nodes.map((_, i) => nodes.map((__, j) => (i === j ? 0 : 1)));
		const { container } = await renderChart(<Chord nodes={nodes} matrix={matrix} />, "[data-hex-chord]");
		for (const text of all(container, "[data-hex-chord-arc] text")) {
			const degrees = Number(/rotate\((-?[\d.]+)/.exec(text.getAttribute("transform") ?? "")?.[1]);
			expect(Math.cos((degrees * Math.PI) / 180), text.textContent ?? "").toBeGreaterThan(0);
		}
	});
});

describe("keyboard access for hierarchy charts", () => {
	const tree = { id: "r", label: "Root", children: [{ id: "x", label: "Leaf", value: 3 }] };

	it("MindMap", async () => {
		const onNodeClick = vi.fn();
		await renderChart(<MindMap root={tree} onNodeClick={onNodeClick} />, "[data-hex-mind-map]");
		fireEvent.keyDown(screen.getByRole("button", { name: "Leaf" }), { key: "Enter" });
		expect(onNodeClick).toHaveBeenCalledWith(tree.children[0]);
	});

	it("Dendrogram", async () => {
		const onLeafClick = vi.fn();
		await renderChart(<Dendrogram root={tree} onLeafClick={onLeafClick} />, "[data-hex-dendrogram]");
		expect(screen.getAllByRole("button")).toHaveLength(1);
		fireEvent.keyDown(screen.getByRole("button", { name: "Leaf" }), { key: " " });
		expect(onLeafClick).toHaveBeenCalledWith(tree.children[0]);
	});

	it("TreeMap", async () => {
		const onLeafClick = vi.fn();
		await renderChart(<TreeMap root={tree} onLeafClick={onLeafClick} />, "[data-hex-tree-map]");
		fireEvent.keyDown(screen.getByRole("button", { name: "Leaf: 3" }), { key: "Enter" });
		expect(onLeafClick).toHaveBeenCalledWith(tree.children[0]);
	});
});

describe("interactive charts", () => {
	const noop = () => {};
	const nodes = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
	const edges = [{ source: "a", target: "b", value: 1 }];
	const root = { id: "r", label: "R", children: [{ id: "x", label: "X", value: 1, children: undefined }] };
	const charts: Array<[string, React.ReactElement]> = [
		["Arc", <Arc key="1" nodes={nodes} edges={edges} onEdgeHover={noop} onNodeClick={noop} />],
		["Chord", <Chord key="2" nodes={nodes} matrix={[[0, 1], [1, 0]]} onChordHover={noop} onNodeClick={noop} />],
		["Dendrogram", <Dendrogram key="3" root={root} onLeafClick={noop} />],
		["Flowchart", <Flowchart key="4" nodes={nodes} edges={edges} onNodeClick={noop} />],
		["Funnel", <Funnel key="5" stages={[{ id: "a", label: "A", value: 1 }]} onStageClick={noop} />],
		["Gantt", <Gantt key="6" tasks={[{ id: "a", label: "A", start: 0, end: 9 }]} onTaskClick={noop} />],
		["Matrix", <Matrix key="7" nodes={nodes} matrix={[[1, 1], [1, 1]]} onCellClick={noop} />],
		["MindMap", <MindMap key="8" root={root} onNodeClick={noop} />],
		["OrgChart", <OrgChart key="9" root={root} />],
		["Pyramid", <Pyramid key="10" tiers={nodes} onTierClick={noop} />],
		["Sankey", <Sankey key="11" nodes={nodes} links={edges} onLinkHover={noop} onNodeClick={noop} />],
		["Sequence", <Sequence key="12" actors={nodes} messages={[{ from: "a", to: "b" }]} onActorClick={noop} onMessageClick={noop} />],
		["Sunburst", <Sunburst key="13" root={root} onSegmentClick={noop} />],
		["TimeAxis", <TimeAxis key="14" events={[{ id: "a", label: "A", date: 0 }]} onEventClick={noop} />],
		["TreeMap", <TreeMap key="15" root={root} onLeafClick={noop} />],
		["Venn", <Venn key="16" sets={nodes} onSetClick={noop} />],
	];

	it.each(charts)("%s is a group whose parts can show a focus outline", async (_name, chart) => {
		const { container } = await renderChart(chart, "svg");
		// role="img" would hide the buttons inside it.
		expect(find(container, "svg")).toHaveAttribute("role", "group");
		const parts = all(container, '[role="button"]');
		expect(parts.length).toBeGreaterThan(0);
		for (const part of parts) {
			expect(part.getAttribute("class")).toContain("focus-visible:outline-2");
			// In Tailwind 4 this also removes the outline that outline-2 draws.
			expect(part.getAttribute("class")).not.toContain("outline-none");
		}
	});
});

describe("Sequence regressions", () => {
	const actors = ["Browser", "API", "Database"].map((id) => ({ id, label: id }));

	it.each([1, 3, 8])("keeps %i actor headers inside the chart and apart", (n) => {
		const many = Array.from({ length: n }, (_, i) => ({ id: `${i}`, label: `Actor number ${i}` }));
		const { container } = render(<Sequence actors={many} messages={[]} width={720} />);
		const rects = all(container, "[data-hex-sequence-actor] rect").map((r) => [num(r, "x"), num(r, "x") + num(r, "width")] as const);
		expect(rects[0]?.[0]).toBeGreaterThanOrEqual(0);
		expect(rects.at(-1)?.[1]).toBeLessThanOrEqual(720);
		rects.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(rects[i]?.[1] ?? Number.NaN));
	});

	it("draws the last actor's self-call to the left", () => {
		const { container } = render(<Sequence actors={actors} messages={[{ from: "Database", to: "Database", label: "vacuum" }]} />);
		const text = find(container, "[data-hex-sequence-message] text");
		expect(text).toHaveAttribute("text-anchor", "end");
		expect(num(text, "x")).toBeLessThan(num(all(container, "[data-hex-sequence-lifeline]").at(-1) ?? text, "x1"));
	});

	it("leaves no gap for skipped messages", () => {
		const { container } = render(
			<Sequence actors={actors} messages={[{ from: "ghost", to: "API" }, { from: "ghost", to: "API" }, { from: "API", to: "Browser" }]} />,
		);
		const y = num(find(container, "[data-hex-sequence-message] line"), "y1");
		expect(y).toBeLessThan(num(find(container, "svg"), "height"));
	});
});

describe("Flowchart regressions", () => {
	const chain = (ids: string[]) => ({
		nodes: ids.map((id) => ({ id, label: id })),
		edges: ids.slice(1).map((target, i) => ({ source: ids[i] ?? "", target })),
	});

	it("keeps the first and last node inside the chart", () => {
		const { container } = render(<Flowchart direction="horizontal" {...chain(["Start", "Check", "Done"])} />);
		const row = boxes(container, "[data-hex-flowchart-node]");
		expect(row[0]?.[0]).toBeGreaterThanOrEqual(0);
		expect(row[2]?.[1]).toBeLessThanOrEqual(720);
	});

	it.each([4, 8])("fits %i nodes in one rank", (n) => {
		const kids = Array.from({ length: n }, (_, i) => `k${i}`);
		const { container } = render(
			<Flowchart nodes={["r", ...kids].map((id) => ({ id, label: id }))} edges={kids.map((target) => ({ source: "r", target }))} />,
		);
		const row = boxes(container, '[data-rank="1"]').sort((a, b) => a[0] - b[0]);
		row.slice(1).forEach(([left], i) => expect(left).toBeGreaterThan(row[i]?.[1] ?? Number.NaN));
	});

	it("ranks a very long chain without overflowing the stack", () => {
		const { nodes, edges } = chain(Array.from({ length: 12000 }, (_, i) => `${i}`));
		const { container } = render(<Flowchart nodes={nodes.reverse()} edges={edges} />);
		expect(find(container, "[data-hex-flowchart-node]")).toHaveAttribute("data-rank", "11999");
	}, 30_000);

	it("places negative and fractional ranks", () => {
		const { container } = render(
			<Flowchart nodes={[{ id: "a", label: "a", rank: -1 }, { id: "b", label: "b", rank: 1.5 }]} edges={[]} />,
		);
		const [a = [-1, -1], b = [-1, -1]] = all(container, "[data-hex-flowchart-node]").map(translate);
		expect(Math.min(...a, ...b)).toBeGreaterThanOrEqual(0);
		expect(b[1]).toBeGreaterThan(a[1]);
	});
});

describe("Matrix regressions", () => {
	const nodes = ["Alice", "A very long column label"].map((label) => ({ id: label, label }));

	it("keeps column labels above the cells and shortens long ones", () => {
		const { container } = render(<Matrix nodes={nodes} matrix={[[1, 2], [3, 4]]} />);
		const [, long] = all(container, "[data-hex-matrix-cols] text");
		// End-anchored text turned +45 degrees rises up and left, away from the grid.
		expect(long?.getAttribute("text-anchor")).toBe("end");
		expect(long?.getAttribute("transform")).toMatch(/^rotate\(45 /);
		expect(long?.textContent).toContain("…");
		expect(long?.querySelector("title")?.textContent).toBe(nodes[1]?.label);
	});

	it("shades negative values by size", () => {
		const { container } = render(<Matrix nodes={nodes} matrix={[[1, 2], [3, -9]]} />);
		expect(num(all(container, "rect").at(-1) ?? container.children[0] ?? document.body, "fill-opacity")).toBeCloseTo(0.95);
	});
});

describe("Dendrogram regressions", () => {
	const root = { id: "r", label: "R", children: [{ id: "a", label: "A" }, { id: "b", label: "B" }] };

	it("branches at the parent", async () => {
		const { container } = await renderChart(<Dendrogram root={root} />, "[data-hex-dendrogram]");
		const d = find(container, "[data-hex-dendrogram-links] path").getAttribute("d") ?? "";
		expect(d).toMatch(/^M[\d.]+,[\d.]+ V[\d.]+ H[\d.]+$/);
	});

	it("branches at the parent when vertical", async () => {
		const { container } = await renderChart(<Dendrogram root={root} orientation="vertical" />, "[data-hex-dendrogram]");
		const d = find(container, "[data-hex-dendrogram-links] path").getAttribute("d") ?? "";
		expect(d).toMatch(/^M[\d.]+,[\d.]+ H[\d.]+ V[\d.]+$/);
	});
});

describe("TimeAxis regressions", () => {
	it("keeps the last label inside and labels on one row apart", () => {
		const { container } = render(
			<TimeAxis
				events={[
					{ id: "1", label: "Kickoff meeting", date: "2025-01-01" },
					{ id: "2", label: "Design review", date: "2025-01-31" },
					{ id: "3", label: "Third release", date: "2025-12-01" },
				]}
			/>,
		);
		const events = all(container, "[data-hex-time-axis-event]");
		expect(events[0]?.getAttribute("data-row")).not.toBe(events[1]?.getAttribute("data-row"));
		expect(events[2]?.querySelector("text")).toHaveAttribute("text-anchor", "end");
	});

	const outside = [
		{ id: "1", label: "early", date: "2025-01-01" },
		{ id: "2", label: "inside", date: "2025-06-01" },
		{ id: "3", label: "late", date: "2025-12-01" },
	];

	it("leaves out events outside the range, and does not count them", () => {
		const { container } = render(<TimeAxis start="2025-05-01" end="2025-07-01" events={outside} />);
		expect(all(container, "circle")).toHaveLength(1);
		expect(find(container, "desc").textContent).toContain("1 event,");
	});

	it("accepts start and end the wrong way round", () => {
		const { container } = render(<TimeAxis start="2025-07-01" end="2025-05-01" events={outside} />);
		const cx = num(find(container, "circle"), "cx");
		expect(cx).toBeGreaterThan(32);
		expect(cx).toBeLessThan(688);
	});

	it("gives each category its own rows", () => {
		const { container } = render(
			<TimeAxis events={outside.map((e, i) => ({ ...e, category: i === 1 ? "y" : "x" }))} />,
		);
		expect(all(container, "[data-hex-time-axis-event]").map((e) => e.getAttribute("data-row"))).toEqual(["0", "1", "0"]);
	});
});

describe("Gantt regressions", () => {
	it("keeps the label but skips the bar and arrows of a task without a valid date", () => {
		const { container } = render(
			<Gantt
				tasks={[
					{ id: "a", label: "A", start: "2025-01-01", end: "2025-01-20" },
					{ id: "b", label: "B", start: "TBD", end: "2025-02-10", dependencies: ["a"] },
				]}
				onTaskClick={() => {}}
			/>,
		);
		expect(container.innerHTML).not.toContain("NaN");
		expect(all(container, "[data-hex-gantt-dep]")).toHaveLength(0);
		expect(all(container, "[data-hex-gantt-labels] text")).toHaveLength(2);
		expect(screen.getAllByRole("button")).toHaveLength(1);
	});
});

describe("long labels", () => {
	const long = "Finalize the vendor contract negotiation";

	it("Gantt shortens them and keeps the full text in a title", () => {
		const { container } = render(<Gantt tasks={[{ id: "a", label: long, start: 0, end: 9 }]} />);
		expect(find(container, "[data-hex-gantt-labels] title").textContent).toBe(long);
	});

	it("Arc keeps the first and last label inside the chart", () => {
		const nodes = ["Christopher Robinson", "B", "Carol Danvers-Smith"].map((id) => ({ id, label: id }));
		const { container } = render(<Arc nodes={nodes} edges={[]} />);
		const [first, middle, last] = all(container, "[data-hex-arc-node] text");
		expect(first).toHaveAttribute("text-anchor", "start");
		expect(middle).toHaveAttribute("text-anchor", "middle");
		expect(last).toHaveAttribute("text-anchor", "end");
	});

	it("Dendrogram gives them room, then shortens", async () => {
		const label = "An extremely long leaf label that cannot fit in the chart at all";
		const { container } = await renderChart(
			<Dendrogram root={{ id: "r", label: "R", children: [{ id: "a", label }] }} />,
			"[data-hex-dendrogram]",
		);
		const leaf = find(container, '[data-leaf="true"]');
		expect(translate(leaf)[0]).toBeLessThan(400);
		expect(find(leaf, "title").textContent).toBe(label);
	});

	it("MindMap points left-hand labels outwards and keeps the root dot whole", async () => {
		const root = { id: "r", label: "R", children: ["Design system", "Infrastructure", "Docs", "Ads"].map((l) => ({ id: l, label: l })) };
		const radial = await renderChart(<MindMap root={root} width={400} height={400} />, "[data-hex-mind-map]");
		for (const node of all(radial.container, '[data-depth="1"]')) {
			const [x] = translate(node);
			expect(find(node, "text").getAttribute("text-anchor")).toBe(x < -1 ? "end" : "start");
			expect(Math.abs(x) + 8 + (find(node, "text").textContent ?? "").length * 6).toBeLessThanOrEqual(200);
		}
		const flat = await renderChart(<MindMap root={root} orientation="horizontal" />, '[data-orientation="horizontal"]');
		expect(translate(find(flat.container, '[data-depth="0"]'))[0]).toBe(16);
	});

	it("TreeMap shortens to the tile", async () => {
		const root = { id: "r", label: "r", children: Array.from({ length: 60 }, (_, i) => ({ id: `${i}`, label: `node_modules/package-${i}`, value: 1 })) };
		const { container } = await renderChart(<TreeMap root={root} />, "[data-hex-tree-map]");
		const leaf = find(container, "[data-hex-tree-map-leaf]");
		expect(find(leaf, "title").textContent).toBe("node_modules/package-0");
		expect(find(leaf, "text").textContent).toContain("…");
	});

	it("Venn keeps two labels in their own halves", () => {
		const { container } = render(
			<Venn sets={["Registered customers in Europe", "Newsletter subscribers worldwide"].map((label) => ({ id: label, label, value: 5 }))} />,
		);
		const [label] = all(container, "[data-hex-venn-label]");
		expect(label?.querySelector("title")?.textContent).toBe("Registered customers in Europe (5)");
		expect(label?.lastChild?.textContent).toMatch(/… \(5\)$/);
	});
});

describe("Arc regressions", () => {
	it("keeps wide arcs inside and draws self links as a loop", () => {
		const nodes = ["a", "b", "c"].map((id) => ({ id, label: id }));
		const { container } = render(
			<Arc width={1000} height={300} nodes={nodes} edges={[{ source: "a", target: "c" }, { source: "b", target: "b" }]} />,
		);
		const [wide = [], loop = []] = all(container, "[data-hex-arc-edge]").map((p) => (p.getAttribute("d") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? []);
		// The top of this curve is a quarter of the baseline plus three quarters of the control point.
		expect(0.25 * (wide[1] ?? Number.NaN) + 0.75 * (wide[3] ?? Number.NaN)).toBeGreaterThanOrEqual(0);
		expect(loop[2]).not.toBe(loop[4]);
	});
});

describe("numbers on server-rendered charts", () => {
	it("do not depend on the visitor's locale", () => {
		const original = Number.prototype.toLocaleString;
		const spy = vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (this: number, locale, options) {
			return original.call(this, locale ?? "de-DE", options);
		});
		const { container } = render(
			<>
				<Funnel stages={[{ id: "a", label: "A", value: 1000 }]} />
				<Pyramid tiers={[{ id: "a", label: "A", value: 1000 }]} />
			</>,
		);
		expect(all(container, "text").map((t) => t.textContent)).toEqual(["A · 1,000", "A · 1,000"]);
		act(() => spy.mockRestore());
	});
});
