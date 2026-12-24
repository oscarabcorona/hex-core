import { render, screen } from "@testing-library/react";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Chord } from "./chord/chord.js";
import { Dendrogram } from "./dendrogram/dendrogram.js";
import { MindMap } from "./mind-map/mind-map.js";
import { OrgChart } from "./org-chart/org-chart.js";
import { Sankey } from "./sankey/sankey.js";
import { Sunburst } from "./sunburst/sunburst.js";
import { TreeMap } from "./tree-map/tree-map.js";

// Stands in for a chunk that fails to download.
const { fail } = vi.hoisted(() => ({
	fail: () => {
		throw new Error("chunk failed");
	},
}));
vi.mock("d3-hierarchy", fail);
vi.mock("d3-shape", fail);
vi.mock("d3-sankey", fail);
vi.mock("d3-chord", fail);

const root = { id: "r", label: "R", value: 1 };
const charts: Array<[string, React.ReactElement]> = [
	["Chord", <Chord key="c" nodes={[]} matrix={[]} />],
	["Dendrogram", <Dendrogram key="d" root={root} />],
	["MindMap", <MindMap key="m" root={root} />],
	["OrgChart", <OrgChart key="o" root={root} />],
	["Sankey", <Sankey key="s" nodes={[]} links={[]} />],
	["Sunburst", <Sunburst key="b" root={root} />],
	["TreeMap", <TreeMap key="t" root={root} />],
];

describe("charts whose d3 chunk fails to load", () => {
	it.each(charts)("%s says so instead of loading forever", async (_name, chart) => {
		const { container } = render(chart);
		expect(await screen.findByRole("alert")).toHaveTextContent("This chart could not load.");
		expect(container.querySelector("[aria-busy]")).toBeNull();
	});
});
