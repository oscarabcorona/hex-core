import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog.js";
import { AreaChart, BarChart, LineChart, PieChart } from "./chart.js";

const DATA = [
	{ month: "Jan", desktop: 100, mobile: 40 },
	{ month: "Feb", desktop: 200, mobile: -60 },
	{ month: "Mar", desktop: null, mobile: 80 },
];
const SERIES = [
	{ key: "desktop", label: "Desktop" },
	{ key: "mobile", label: "Mobile" },
] as const;
const COMMON = { label: "Visitors", data: DATA, categoryKey: "month", series: SERIES } as const;

const plot = () => screen.getByRole("group", { name: /^Visitors\. / });
const tooltip = (root: HTMLElement) => root.querySelector("[data-chart-tooltip]");
const marks = (root: HTMLElement, kind: string) => root.querySelectorAll(`[data-chart-${kind}]`);

describe("chart frame", () => {
	it("has a name and a data table with every value", () => {
		render(<BarChart {...COMMON} categoryLabel="Month" />);
		expect(screen.getByRole("figure", { name: "Visitors" })).toBeInTheDocument();
		const table = screen.getByRole("table", { name: "Visitors" });
		expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
			"Month",
			"Desktop",
			"Mobile",
		]);
		const february = within(table).getByRole("row", { name: /Feb/ });
		expect(within(february).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
			"200",
			"-60",
		]);
		expect(within(table).getByRole("row", { name: /Mar/ })).toHaveTextContent("–");
	});

	it("steps through the points by keyboard, announces them, and dismisses on Escape", async () => {
		const user = userEvent.setup();
		const { container } = render(<BarChart {...COMMON} />);
		await user.tab();
		expect(plot()).toHaveFocus();
		expect(screen.getByRole("status")).toHaveTextContent("Jan: Desktop 100, Mobile 40");
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("status")).toHaveTextContent("Feb: Desktop 200, Mobile -60");
		expect(tooltip(container)).toHaveTextContent("Feb");
		await user.keyboard("{End}{ArrowRight}");
		expect(screen.getByRole("status")).toHaveTextContent("Mar: Desktop –, Mobile 80");
		await user.keyboard("{Home}{ArrowLeft}");
		expect(screen.getByRole("status")).toHaveTextContent("Jan");
		await user.keyboard("{Escape}");
		expect(tooltip(container)).toBeNull();
		expect(plot()).toHaveFocus();
	});

	it("dismisses the tooltip before a dialog around it closes", async () => {
		const user = userEvent.setup();
		const { container } = render(
			<Dialog defaultOpen>
				<DialogContent aria-describedby={undefined}>
					<DialogTitle>Report</DialogTitle>
					<BarChart {...COMMON} />
				</DialogContent>
			</Dialog>,
		);
		act(() => plot().focus());
		await user.keyboard("{ArrowRight}{Escape}");
		expect(tooltip(container.ownerDocument.body)).toBeNull();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("shows the point under the pointer without announcing it", () => {
		const { container } = render(<BarChart {...COMMON} />);
		plot().getBoundingClientRect = () => new DOMRect(0, 0, 480, 280);
		fireEvent.pointerMove(plot(), { clientX: 260, clientY: 100 });
		expect(tooltip(container)).toHaveTextContent("Feb");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		fireEvent.pointerLeave(plot());
		expect(tooltip(container)).toBeNull();
	});

	it("lists two series in a legend, and needs none for one", () => {
		const { rerender } = render(<BarChart {...COMMON} />);
		expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
			"Desktop",
			"Mobile",
		]);
		rerender(<BarChart {...COMMON} series={SERIES.slice(0, 1)} />);
		expect(screen.queryByRole("list")).not.toBeInTheDocument();
	});

	it.each([
		["no rows", []],
		["only missing values", [{ month: "Jan", desktop: null, mobile: null }]],
	])("shows the empty state for %s", (_, data) => {
		render(<BarChart {...COMMON} data={data} emptyText="Nothing yet" />);
		expect(screen.getByText("Nothing yet")).toBeInTheDocument();
		expect(screen.queryByRole("group")).not.toBeInTheDocument();
	});

	it("drops the tooltip when the data shrinks past the active point", async () => {
		const { container, rerender } = render(<BarChart {...COMMON} />);
		act(() => plot().focus());
		await userEvent.keyboard("{End}");
		rerender(<BarChart {...COMMON} data={DATA.slice(0, 1)} />);
		expect(tooltip(container)).toBeNull();
	});

	it("formats values and ticks", () => {
		const { container } = render(
			<BarChart
				{...COMMON}
				data={[{ month: "Jan", desktop: 41_500, mobile: 0 }]}
				valueFormat={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
			/>,
		);
		expect(screen.getByRole("cell", { name: "$41,500" })).toBeInTheDocument();
		expect([...container.querySelectorAll("svg text")].map((node) => node.textContent)).toContain("$20K");
	});

	it("renders on the server and forwards ref and className", () => {
		expect(renderToString(<LineChart {...COMMON} />)).toContain("data-chart-line");
		const ref = createRef<HTMLElement>();
		render(<BarChart {...COMMON} ref={ref} className="custom" />);
		expect(ref.current).toBe(screen.getByRole("figure"));
		expect(ref.current).toHaveClass("custom");
	});
});

describe("BarChart", () => {
	it("draws one bar per value and none for zero or a gap", () => {
		const { container, rerender } = render(<BarChart {...COMMON} />);
		expect(marks(container, "bar")).toHaveLength(5);
		rerender(<BarChart {...COMMON} data={[{ month: "Jan", desktop: 0, mobile: 5 }]} />);
		expect(marks(container, "bar")).toHaveLength(1);
	});

	it("puts stacked series in one column and grouped ones side by side", () => {
		const starts = (root: HTMLElement) =>
			new Set([...marks(root, "bar")].map((bar) => bar.getAttribute("d")?.match(/^M([\d.]+)/)?.[1]));
		const one = [{ month: "Jan", desktop: 10, mobile: 20 }];
		const { container, rerender } = render(<BarChart {...COMMON} data={one} />);
		expect(starts(container).size).toBe(2);
		rerender(<BarChart {...COMMON} data={one} layout="stacked" />);
		expect(starts(container).size).toBe(1);
	});

	it("draws horizontally and reads the pointer along the other axis", () => {
		const { container } = render(<BarChart {...COMMON} orientation="horizontal" />);
		plot().getBoundingClientRect = () => new DOMRect(0, 0, 480, 280);
		fireEvent.pointerMove(plot(), { clientX: 10, clientY: 240 });
		expect(tooltip(container)).toHaveTextContent("Mar");
	});

	it("prints values at the bar ends when asked", () => {
		const { container } = render(<BarChart {...COMMON} data={DATA.slice(0, 1)} showValues />);
		expect([...container.querySelectorAll("svg text")].map((node) => node.textContent)).toEqual(
			expect.arrayContaining(["100", "40"]),
		);
	});
});

describe("LineChart and AreaChart", () => {
	it("draws a line per series and breaks it at a gap", () => {
		const data = [1, 2, null, 4, 5].map((desktop, index) => ({ month: `M${index}`, desktop }));
		const { container } = render(
			<LineChart
				label="Visitors"
				data={data}
				categoryKey="month"
				series={[{ key: "desktop", label: "Desktop" }]}
			/>,
		);
		const [line] = marks(container, "line");
		expect(line?.getAttribute("d")?.match(/M/g)).toHaveLength(2);
	});

	it("starts above zero only when asked", () => {
		const data = [{ month: "Jan", desktop: 1000, mobile: 1004 }];
		const ticks = (root: HTMLElement) =>
			[...root.querySelectorAll("svg text")].map((node) => node.textContent);
		const { container, rerender } = render(<LineChart {...COMMON} data={data} />);
		expect(ticks(container)).toContain("0");
		rerender(<LineChart {...COMMON} data={data} includeZero={false} />);
		expect(ticks(container)).not.toContain("0");
	});

	it("draws a marker for a single point", () => {
		const { container } = render(
			<LineChart {...COMMON} data={DATA.slice(0, 1)} series={SERIES.slice(0, 1)} />,
		);
		expect(container.querySelectorAll("figure svg circle")).toHaveLength(1);
	});

	it("raises the axis to the total when stacked", () => {
		const data = [
			{ month: "Jan", desktop: 90, mobile: 90 },
			{ month: "Feb", desktop: 90, mobile: 90 },
		];
		const top = (root: HTMLElement) =>
			Math.max(...[...root.querySelectorAll("svg text")].map((node) => Number(node.textContent) || 0));
		const { container, rerender } = render(<AreaChart {...COMMON} data={data} />);
		expect(marks(container, "area")).toHaveLength(2);
		expect(top(container)).toBe(100);
		rerender(<AreaChart {...COMMON} data={data} stacked />);
		expect(top(container)).toBe(200);
	});
});

describe("PieChart", () => {
	const plans = [
		{ plan: "Free", seats: 75 },
		{ plan: "Team", seats: 25 },
		{ plan: "Closed", seats: -10 },
	];
	const pie = { label: "Visitors", categoryKey: "plan", valueKey: "seats" } as const;

	it("shows shares in the legend, and says that negatives are left out", () => {
		const { container } = render(<PieChart {...pie} data={plans} />);
		expect(marks(container, "slice")).toHaveLength(2);
		expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Free75 (75%)");
		expect(screen.getByText(/Negative values/)).toBeInTheDocument();
		expect(screen.getByRole("row", { name: /Closed/ })).toHaveTextContent("-10");
	});

	it("can translate the note about negatives", () => {
		render(<PieChart {...pie} data={plans} negativeText="Sin valores negativos." />);
		expect(screen.getByText("Sin valores negativos.")).toBeInTheDocument();
		expect(screen.queryByText(/Negative values/)).toBeNull();
	});

	it("finds the slice by angle, and nothing in the hole of a donut", () => {
		const { container } = render(<PieChart {...pie} data={plans} donut height={200} centerLabel="100" />);
		plot().getBoundingClientRect = () => new DOMRect(0, 0, 480, 200);
		// Upper left of the center, in the last quarter.
		fireEvent.pointerMove(plot(), { clientX: 240 - 56, clientY: 100 - 56 });
		expect(tooltip(container)).toHaveTextContent("Team");
		fireEvent.pointerMove(plot(), { clientX: 240, clientY: 100 });
		expect(tooltip(container)).toBeNull();
		expect(screen.getByText("100")).toBeInTheDocument();
	});

	it("steps through slices by keyboard", async () => {
		render(<PieChart {...pie} data={plans} />);
		act(() => plot().focus());
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("status")).toHaveTextContent("Team: 25% 25");
	});

	it("shows the empty state when every value is zero", () => {
		render(<PieChart {...pie} data={[{ plan: "Free", seats: 0 }]} />);
		expect(screen.getByText("No data to display")).toBeInTheDocument();
	});
});
