"use client";

import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";
import {
	type BandScale,
	type Point,
	type TickScale,
	arcPath,
	areaPath,
	bandScale,
	barPath,
	estimateTextWidth,
	fitText,
	labelInterval,
	linePath,
	linearScale,
	niceTicks,
	placeLabels,
	pieSlices,
	polarPoint,
	stackValues,
	tickFormat,
	valueExtent,
} from "./chart-math.js";

const FONT_SIZE = 12;
/** Width assumed until the container is measured, and during server rendering. */
const FALLBACK_WIDTH = 480;
const MAX_BAR_THICKNESS = 24;
/** Space that separates touching marks, in place of an outline. */
const MARK_GAP = 2;
/**
 * Order in which series take palette hues. The palette's second and third
 * hues are close for people with a color vision deficiency, so this order
 * keeps them from ever being neighbors.
 */
const HUE_ORDER = [0, 1, 4, 3, 2, 5] as const;

/** One set of values drawn in one color. */
export interface ChartSeries<T extends object> {
	/** Field of each row that holds the number to plot. */
	key: Extract<keyof T, string>;
	/** Name shown in the legend, the tooltip and the data table. */
	label: string;
}

/** Props shared by every chart. */
export interface ChartBaseProps extends Omit<React.HTMLAttributes<HTMLElement>, "children" | "title"> {
	/** Forwarded ref onto the figure element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Accessible name of the chart and caption of its data table. */
	label: string;
	/** Visible one-line summary of what the data shows. */
	description?: string;
	/** Height of the plot in pixels. The width follows the container. */
	height?: number;
	/** Number format for values, such as `{ style: "currency", currency: "USD" }`. */
	valueFormat?: Intl.NumberFormatOptions;
	/** Locale for numbers. Fixed by default so server and browser output agree. */
	locale?: string;
	/** Heading of the category column in the data table. */
	categoryLabel?: string;
	/** Message shown when there is nothing to plot. */
	emptyText?: string;
	/** Shows the data table below the chart. It is always present for screen readers. */
	showTable?: boolean;
	/** Instruction added to the accessible name of the plot, which is a keyboard stop. */
	keyboardHint?: string;
}

/** Props shared by the charts that have axes. */
export interface CartesianChartProps<T extends object> extends ChartBaseProps {
	/** Rows to plot, in display order. A value that is not a finite number is a gap. */
	data: readonly T[];
	/** Field of each row that names its category. */
	categoryKey: Extract<keyof T, string>;
	/** Series to draw. Colors follow this order; keep it to six or fewer. */
	series: readonly ChartSeries<T>[];
}

/** Props for {@link BarChart}. */
export interface BarChartProps<T extends object> extends CartesianChartProps<T> {
	/** Places the series side by side or on top of each other. */
	layout?: "grouped" | "stacked";
	/** Direction the bars grow. Horizontal suits long category names. */
	orientation?: "vertical" | "horizontal";
	/** Prints the value at the end of each bar that has room. Grouped layout only. */
	showValues?: boolean;
}

/** Props for {@link LineChart}. */
export interface LineChartProps<T extends object> extends CartesianChartProps<T> {
	/** Starts the axis at zero. Turn off to show small changes in large values. */
	includeZero?: boolean;
}

/** Props for {@link AreaChart}. */
export interface AreaChartProps<T extends object> extends CartesianChartProps<T> {
	/** Stacks the series so that the top edge is their total. */
	stacked?: boolean;
}

/** Props for {@link PieChart}. */
export interface PieChartProps<T extends object> extends ChartBaseProps {
	/** Rows to plot, one per slice. */
	data: readonly T[];
	/** Field of each row that names its slice. */
	categoryKey: Extract<keyof T, string>;
	/** Field of each row that holds the number to plot. */
	valueKey: Extract<keyof T, string>;
	/** Cuts out the center. */
	donut?: boolean;
	/** Content for the center of a donut, such as the total. */
	centerLabel?: React.ReactNode;
	/** Heading of the value column in the data table. */
	valueLabel?: string;
	/** Note shown when some values are negative, which have no share. */
	negativeText?: string;
}

interface TooltipRow {
	key: string;
	label: string;
	value: string;
	hue: string;
}

interface ChartTooltip {
	title: string;
	rows: TooltipRow[];
	/** Point the tooltip sits beside. */
	anchor: Point;
	/** Side of the anchor to use. Defaults to the one with more room. */
	side?: "left" | "right";
}

interface LegendEntry {
	key: string;
	label: string;
	hue: string;
	/** Marker shape, or null for a filled square. */
	marker: number | null;
	value?: string;
}

interface ChartTable {
	head: string[];
	rows: { key: string; cells: string[] }[];
}

interface ChartFrameProps {
	base: ChartBaseProps;
	width: number;
	height: number;
	// Derived, because the React 18 and 19 types of a ref differ.
	plotRef: ReturnType<typeof usePlotWidth>[0];
	/** Number of points the arrow keys step through; 0 shows the empty state. */
	count: number;
	legend: LegendEntry[];
	table: ChartTable;
	note?: string;
	/** Find the point under the pointer, or null when there is none. */
	locate: (point: Point) => number | null;
	/** Describe one point for the tooltip and the announcement. */
	describe: (index: number) => ChartTooltip;
	/** Draw the marks, given the active point. */
	draw: (active: number | null) => React.ReactNode;
	overlay?: React.ReactNode;
}

interface ActivePoint {
	index: number;
	/** Keyboard moves are announced; pointer moves are not. */
	source: "pointer" | "keyboard";
}

/**
 * Pick the color of a series by its position.
 * @param index - Position of the series or slice
 * @returns A palette color
 */
function seriesHue(index: number): string {
	return pickChartHue(HUE_ORDER[index % HUE_ORDER.length] ?? 0);
}

/**
 * Read a number from a row.
 * @param row - The row
 * @param key - The field
 * @returns The number, or null when the field holds anything else
 */
function readNumber<T extends object>(row: T, key: Extract<keyof T, string>): number | null {
	const value: unknown = row[key];
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Track the rendered width of the plot.
 * @returns A ref for the plot element and its width in pixels
 */
function usePlotWidth() {
	const plotRef = React.useRef<HTMLDivElement>(null);
	const [width, setWidth] = React.useState(FALLBACK_WIDTH);

	React.useEffect(() => {
		const plot = plotRef.current;
		if (!plot) return;
		const measure = (): void => {
			// Zero means hidden, for example in an inactive tab.
			if (plot.clientWidth > 0) setWidth(plot.clientWidth);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(plot);
		return () => observer.disconnect();
	}, []);

	return [plotRef, width] as const;
}

/**
 * Marker drawn on lines and in their legend. Each series has its own shape,
 * so that color is never the only way to tell two lines apart.
 * @returns An SVG shape
 */
function ChartMarker({
	shape,
	x,
	y,
	radius = 4,
	hue,
}: {
	shape: number;
	x: number;
	y: number;
	radius?: number;
	hue: string;
}) {
	const r = radius * 1.2;
	const shapes = [
		null,
		`M${x - radius} ${y - radius}h${radius * 2}v${radius * 2}h${radius * -2}z`,
		`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`,
		`M${x} ${y - r}L${x + r} ${y + radius}H${x - r}Z`,
		`M${x} ${y + r}L${x + r} ${y - radius}H${x - r}Z`,
		`M${x - r} ${y - 1.5}H${x - 1.5}V${y - r}H${x + 1.5}V${y - 1.5}H${x + r}V${y + 1.5}H${x + 1.5}V${y + r}H${x - 1.5}V${y + 1.5}H${x - r}Z`,
	];
	const path = shapes[shape % shapes.length];
	// The ring in the page color keeps overlapping markers apart.
	const paint = { fill: hue, stroke: "hsl(var(--background))", strokeWidth: 2 };
	const ordered = { ...paint, paintOrder: "stroke" };
	return path ? (
		<path d={path} style={ordered} />
	) : (
		<circle cx={x} cy={y} r={radius} style={ordered} />
	);
}

/**
 * Names of the series beside their colors.
 * @returns A list, or nothing when there are no entries
 */
function ChartLegend({ entries }: { entries: LegendEntry[] }) {
	if (entries.length === 0) return null;
	return (
		<ul className="m-0 flex list-none flex-wrap gap-x-[var(--space-4,1rem)] gap-y-[var(--space-1,0.25rem)] p-0 text-xs text-muted-foreground">
			{entries.map((entry) => (
				<li key={entry.key} className="flex items-center gap-1.5">
					<svg width={16} height={12} viewBox="0 0 16 12" aria-hidden="true" className="shrink-0">
						{entry.marker === null ? (
							<rect x={3} y={1} width={10} height={10} rx={2} fill={entry.hue} />
						) : (
							<>
								<line x1={0} x2={16} y1={6} y2={6} stroke={entry.hue} strokeWidth={2} />
								<ChartMarker shape={entry.marker} x={8} y={6} hue={entry.hue} radius={3.5} />
							</>
						)}
					</svg>
					<span>{entry.label}</span>
					{entry.value === undefined ? null : (
						<span className="font-medium tabular-nums text-foreground">{entry.value}</span>
					)}
				</li>
			))}
		</ul>
	);
}

/**
 * Shell around every chart: legend, keyboard and pointer handling, tooltip,
 * announcement, empty state and the data table.
 * @returns A figure element
 */
function ChartFrame({
	base,
	width,
	height,
	plotRef,
	count,
	legend,
	table,
	note,
	locate,
	describe,
	draw,
	overlay,
}: ChartFrameProps) {
	const {
		ref,
		label,
		description,
		height: _height,
		valueFormat: _valueFormat,
		locale: _locale,
		categoryLabel: _categoryLabel,
		emptyText = "No data to display",
		showTable = false,
		keyboardHint = "Use the arrow keys to read each value.",
		className,
		...figureProps
	} = base;
	const [active, setActive] = React.useState<ActivePoint | null>(null);
	// The data can shrink while a point is active.
	const current = active && active.index < count ? active : null;
	const tooltip = current ? describe(current.index) : null;
	const hasTooltip = tooltip !== null;

	// In the capture phase on the window: a dialog around the chart listens on the
	// document, and must close only when there is no tooltip left to dismiss.
	React.useEffect(() => {
		if (!hasTooltip) return;
		const handleEscape = (event: KeyboardEvent): void => {
			if (event.key !== "Escape" || !(event.target instanceof Node)) return;
			if (!plotRef.current?.contains(event.target)) return;
			event.preventDefault();
			event.stopPropagation();
			setActive(null);
		};
		window.addEventListener("keydown", handleEscape, true);
		return () => window.removeEventListener("keydown", handleEscape, true);
	}, [hasTooltip, plotRef]);
	const spoken =
		tooltip && current?.source === "keyboard"
			? `${tooltip.title}: ${tooltip.rows.map((row) => `${row.label} ${row.value}`).join(", ")}`
			: "";

	/**
	 * Activate the point under the pointer.
	 * @param event - A pointer event on the plot
	 */
	function handlePointer(event: React.PointerEvent<HTMLDivElement>): void {
		const box = event.currentTarget.getBoundingClientRect();
		const scale = box.width > 0 ? width / box.width : 1;
		const index = locate({
			x: (event.clientX - box.left) * scale,
			y: (event.clientY - box.top) * scale,
		});
		setActive(index === null ? null : { index, source: "pointer" });
	}

	/**
	 * Step through the points.
	 * @param event - A key press on the plot
	 */
	function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
		const last = count - 1;
		const index = current?.index ?? -1;
		let next: number;
		switch (event.key) {
			case "ArrowRight":
			case "ArrowDown":
				next = Math.min(last, index + 1);
				break;
			case "ArrowLeft":
			case "ArrowUp":
				next = Math.max(0, index - 1);
				break;
			case "Home":
				next = 0;
				break;
			case "End":
				next = last;
				break;
			default:
				return;
		}
		event.preventDefault();
		setActive({ index: next, source: "keyboard" });
	}

	return (
		<figure
			ref={ref}
			aria-label={label}
			className={cn(
				"relative m-0 flex w-full min-w-0 flex-col gap-[var(--space-3,0.75rem)] text-foreground",
				className,
			)}
			{...figureProps}
		>
			{description ? <p className="m-0 text-sm text-muted-foreground">{description}</p> : null}
			{count > 0 ? <ChartLegend entries={legend} /> : null}
			<div ref={plotRef} className="relative w-full min-w-0">
				{count === 0 ? (
					<p
						className="m-0 flex items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground"
						style={{ height }}
					>
						{emptyText}
					</p>
				) : (
					<>
						<div
							role="group"
							aria-roledescription="chart"
							aria-label={`${label}. ${keyboardHint}`}
							tabIndex={0}
							className="rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
							onKeyDown={handleKeyDown}
							onFocus={() => setActive((point) => point ?? { index: 0, source: "keyboard" })}
							onBlur={() => setActive(null)}
							onPointerDown={handlePointer}
							onPointerMove={handlePointer}
							onPointerLeave={(event) => {
								// A finger leaves on every tap; its tooltip stays until blur.
								if (event.pointerType !== "touch") setActive(null);
							}}
						>
							<svg
								viewBox={`0 0 ${width} ${height}`}
								width={width}
								height={height}
								aria-hidden="true"
								// Axes run left to right in every language; without this,
								// start and end text anchors would swap sides.
								style={{ direction: "ltr" }}
								className="block h-auto max-w-full"
							>
								{draw(current?.index ?? null)}
							</svg>
						</div>
						{overlay}
						{tooltip ? <ChartTooltipCard tooltip={tooltip} width={width} /> : null}
						<span role="status" className="sr-only">
							{spoken}
						</span>
					</>
				)}
			</div>
			{note ? <p className="m-0 text-xs text-muted-foreground">{note}</p> : null}
			{count > 0 ? (
				<div className={showTable ? "overflow-x-auto" : "sr-only"}>
					<table className="w-full border-collapse text-start text-sm">
						<caption className="sr-only">{label}</caption>
						<thead>
							<tr>
								{table.head.map((heading, column) => (
									<th
										key={`${column}-${heading}`}
										scope="col"
										className={cn(
											"border-b border-border py-1.5 font-medium text-muted-foreground",
											column === 0 ? "text-start" : "ps-[var(--space-4,1rem)] text-end",
										)}
									>
										{heading}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{table.rows.map(({ key, cells: [name, ...values] }) => (
								<tr key={key}>
									<th scope="row" className="border-b border-border py-1.5 text-start font-normal">
										{name}
									</th>
									{values.map((value, column) => (
										<td
											key={table.head[column + 1]}
											className="border-b border-border py-1.5 ps-[var(--space-4,1rem)] text-end tabular-nums"
										>
											{value}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : null}
		</figure>
	);
}

/**
 * Values of the active point. Hidden from assistive technology, which gets
 * the announcement and the table instead.
 * @returns A card beside the anchor, on the side with more room
 */
function ChartTooltipCard({ tooltip, width }: { tooltip: ChartTooltip; width: number }) {
	const { anchor, title, rows, side } = tooltip;
	const flip = side ? side === "left" : anchor.x > width / 2;
	return (
		<div
			aria-hidden="true"
			data-chart-tooltip=""
			className="pointer-events-none absolute z-10 w-max max-w-[60%] rounded-md border border-foreground/[0.08] bg-popover px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-xs text-popover-foreground shadow-md"
			style={{
				left: `${(anchor.x / width) * 100}%`,
				top: anchor.y,
				transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, -50%)`,
			}}
		>
			<div className="mb-1 font-medium">{title}</div>
			{rows.map((row) => (
				<div key={row.key} className="flex items-center gap-2">
					<span className="h-0.5 w-3 shrink-0 rounded-full" style={{ backgroundColor: row.hue }} />
					<span className="font-semibold tabular-nums">{row.value}</span>
					<span className="min-w-0 truncate text-muted-foreground">{row.label}</span>
				</div>
			))}
		</div>
	);
}

interface CartesianLayout {
	bands: BandScale;
	/** Map a value to its coordinate on the value axis. */
	toValue: (value: number) => number;
	plot: { left: number; top: number; right: number; bottom: number };
	scale: TickScale;
	tickText: (value: number) => string;
}

interface LayoutInput {
	categories: string[];
	/** Every value the axis has to reach, stack totals included. */
	values: number[];
	includeZero: boolean;
	horizontal: boolean;
	width: number;
	height: number;
	/** Room for value labels past the end of the bars. */
	labelRoom: number;
	valueFormat?: Intl.NumberFormatOptions;
	locale: string;
}

/**
 * Work out scales and margins from the data and the space available.
 * @param input - The data and the size
 * @returns The layout
 */
function layoutCartesian(input: LayoutInput): CartesianLayout {
	const { categories, horizontal, width, height } = input;
	const target = horizontal ? width / 110 : height / 50;
	const scale = niceTicks(
		valueExtent(input.values, input.includeZero),
		Math.max(2, Math.min(6, Math.round(target))),
	);
	const formatter = new Intl.NumberFormat(input.locale, tickFormat(scale, input.valueFormat));
	const tickText = (value: number): string => formatter.format(value);
	const widest = (texts: string[]): number =>
		texts.reduce((most, text) => Math.max(most, estimateTextWidth(text, FONT_SIZE)), 0);

	const side = horizontal
		? Math.min(widest(categories), width * 0.35)
		: widest(scale.ticks.map(tickText));
	const lastTick = scale.ticks[scale.ticks.length - 1] ?? 0;
	const plot = {
		left: Math.ceil(side) + 10,
		top: horizontal ? 4 : 10 + input.labelRoom,
		right:
			width -
			(horizontal
				? Math.max(input.labelRoom, estimateTextWidth(tickText(lastTick), FONT_SIZE) / 2) + 4
				: 8),
		bottom: height - 26,
	};
	return {
		scale,
		tickText,
		plot,
		bands: horizontal
			? bandScale(categories.length, plot.top, plot.bottom - plot.top)
			: bandScale(categories.length, plot.left, plot.right - plot.left),
		toValue: linearScale(
			scale.domain,
			horizontal ? [plot.left, plot.right] : [plot.bottom, plot.top],
		),
	};
}

/**
 * Gridlines, tick labels, category labels and the zero line.
 * @returns SVG elements
 */
function ChartAxes({
	layout,
	categories,
	horizontal,
	width,
}: {
	layout: CartesianLayout;
	categories: string[];
	horizontal: boolean;
	width: number;
}) {
	const { scale, toValue, plot, bands, tickText } = layout;
	const longest = horizontal ? plot.left - 10 : Math.min(120, plot.right - plot.left);
	const names = categories.map((name) => fitText(name, longest, FONT_SIZE));
	const widths = names.map((name) => estimateTextWidth(name, FONT_SIZE));
	const interval = labelInterval(
		horizontal ? FONT_SIZE : widths.reduce((most, size) => Math.max(most, size), 0),
		bands.step,
		horizontal ? 4 : 8,
	);
	const labels = widths
		.map((size, index) => ({ index, at: bands.center(index), width: size }))
		.filter(({ index }) => index % interval === 0);

	return (
		<g fontSize={FONT_SIZE} className="fill-muted-foreground">
			{scale.ticks.map((tick) => {
				const at = toValue(tick);
				// Zero is the line the bars stand on, so it reads stronger.
				const line = tick === 0 ? "stroke-muted-foreground" : "stroke-border";
				return (
					<g key={tick}>
						<line
							x1={horizontal ? at : plot.left}
							x2={horizontal ? at : plot.right}
							y1={horizontal ? plot.top : at}
							y2={horizontal ? plot.bottom : at}
							strokeWidth={1}
							shapeRendering="crispEdges"
							className={line}
						/>
						<text
							x={horizontal ? at : plot.left - 8}
							y={horizontal ? plot.bottom + 17 : at}
							dy={horizontal ? undefined : "0.35em"}
							textAnchor={horizontal ? "middle" : "end"}
							className="tabular-nums"
						>
							{tickText(tick)}
						</text>
					</g>
				);
			})}
			{horizontal
				? labels.map(({ index, at }) => (
						<text key={index} x={plot.left - 8} y={at} dy="0.35em" textAnchor="end">
							{names[index]}
						</text>
					))
				: placeLabels(labels, width).map(({ index, at, left, width: size }) => {
						// The width is an estimate, so a label at the end is anchored there.
						const atEnd = at + size / 2 > width;
						return (
							<text
								key={index}
								x={atEnd ? width : left + size / 2}
								y={plot.bottom + 18}
								textAnchor={atEnd ? "end" : "middle"}
							>
								{names[index]}
							</text>
						);
					})}
		</g>
	);
}

/**
 * Read the rows into the shapes that every chart with axes needs.
 * @param props - The chart props
 * @returns Categories, values, formatter, legend, table and tooltip rows
 */
function readCartesianData<T extends object>(props: CartesianChartProps<T>) {
	const { data, categoryKey, series, valueFormat, locale = "en-US", categoryLabel = "Category" } = props;
	const formatter = new Intl.NumberFormat(locale, valueFormat);
	const format = (value: number | null): string => (value === null ? "–" : formatter.format(value));
	const categories = data.map((row) => String(row[categoryKey] ?? ""));
	/** Values by row, then by series. */
	const matrix = data.map((row) => series.map(({ key }) => readNumber(row, key)));
	const hasData = matrix.some((row) => row.some((value) => value !== null));

	return {
		categories,
		matrix,
		format,
		locale,
		count: hasData ? data.length : 0,
		table: {
			head: [categoryLabel, ...series.map(({ label }) => label)],
			rows: matrix.map((row, index) => ({
				key: `${index}-${categories[index]}`,
				cells: [categories[index] ?? "", ...row.map(format)],
			})),
		} satisfies ChartTable,
		/**
		 * List the series, for the legend. One series needs none.
		 * @param marked - Whether the entries show line markers
		 * @returns The entries
		 */
		legend: (marked: boolean): LegendEntry[] =>
			series.length < 2
				? []
				: series.map(({ key, label }, index) => ({
						key,
						label,
						hue: seriesHue(index),
						marker: marked ? index : null,
					})),
		/**
		 * Describe one category.
		 * @param index - Position of the category
		 * @param anchor - Where the tooltip points
		 * @returns The tooltip
		 */
		describe: (index: number, anchor: Point): ChartTooltip => ({
			title: categories[index] ?? "",
			anchor,
			rows: series.map(({ key, label }, column) => ({
				key,
				label,
				value: format(matrix[index]?.[column] ?? null),
				hue: seriesHue(column),
			})),
		}),
	};
}

/**
 * Compares amounts across categories with grouped or stacked bars.
 * @example
 * ```tsx
 * <BarChart
 *   label="Visitors by month"
 *   data={[{ month: "Jan", desktop: 186, mobile: 80 }]}
 *   categoryKey="month"
 *   series={[{ key: "desktop", label: "Desktop" }, { key: "mobile", label: "Mobile" }]}
 * />
 * ```
 * @returns A figure with the chart and its data table.
 */
function BarChart<T extends object>({
	layout: barLayout = "grouped",
	orientation = "vertical",
	showValues = false,
	...props
}: BarChartProps<T>) {
	const { data: _data, categoryKey: _categoryKey, series, height = 280, valueFormat, ...base } = props;
	const [plotRef, width] = usePlotWidth();
	const chart = readCartesianData(props);
	const horizontal = orientation === "horizontal";
	const stacked = barLayout === "stacked";
	const labeled = showValues && !stacked;

	const segments = chart.matrix.map((row) =>
		stacked ? stackValues(row) : row.map((value) => (value === null ? null : { from: 0, to: value })),
	);
	const ends = segments.flatMap((row) => row.flatMap((segment) => (segment ? [segment.to] : [])));
	const widestLabel = labeled
		? ends.reduce((most, end) => Math.max(most, estimateTextWidth(chart.format(end), FONT_SIZE)), 0)
		: 0;
	const layout = layoutCartesian({
		categories: chart.categories,
		values: ends,
		includeZero: true,
		horizontal,
		width,
		height,
		labelRoom: labeled ? (horizontal ? widestLabel + 8 : 14) : 0,
		valueFormat,
		locale: chart.locale,
	});
	const { bands, toValue, plot } = layout;
	const columns = stacked ? 1 : Math.max(1, series.length);
	const slot = Math.min(MAX_BAR_THICKNESS + MARK_GAP, (bands.step * 0.75) / columns);
	const thickness = Math.max(1, slot - MARK_GAP);

	/**
	 * Print a value past the end of its bar when there is room for it.
	 * @param value - The value
	 * @param cross - Middle of the bar on the category axis
	 * @returns A text element, or null when it would not fit
	 */
	function renderValue(value: number, cross: number): React.ReactNode {
		const text = chart.format(value);
		const size = estimateTextWidth(text, FONT_SIZE);
		const sign = value < 0 ? -1 : 1;
		const end = toValue(value);
		const shared = { fontSize: FONT_SIZE, className: "fill-foreground tabular-nums" };
		if (horizontal) {
			if (slot < FONT_SIZE || (sign < 0 && end - 6 - size < plot.left)) return null;
			return (
				<text {...shared} x={end + 6 * sign} y={cross} dy="0.35em" textAnchor={sign < 0 ? "end" : "start"}>
					{text}
				</text>
			);
		}
		if (size > bands.step / columns || (sign < 0 && end + 16 > plot.bottom)) return null;
		return (
			<text {...shared} x={cross} y={sign < 0 ? end + 14 : end - 6} textAnchor="middle">
				{text}
			</text>
		);
	}

	return (
		<ChartFrame
			base={base}
			width={width}
			height={height}
			plotRef={plotRef}
			count={chart.count}
			legend={chart.legend(false)}
			table={chart.table}
			locate={(point) => bands.indexAt(horizontal ? point.y : point.x)}
			describe={(index) =>
				chart.describe(
					index,
					horizontal
						? { x: (plot.left + plot.right) / 2, y: bands.center(index) }
						: { x: bands.center(index), y: (plot.top + plot.bottom) / 2 },
				)
			}
			draw={(active) => (
				<>
					{active === null ? null : (
						<rect
							x={horizontal ? plot.left : bands.start(active)}
							y={horizontal ? bands.start(active) : plot.top}
							width={horizontal ? plot.right - plot.left : bands.step}
							height={horizontal ? bands.step : plot.bottom - plot.top}
							className="fill-foreground/[0.06]"
						/>
					)}
					<ChartAxes layout={layout} categories={chart.categories} horizontal={horizontal} width={width} />
					{segments.map((row, index) => {
						const first = bands.center(index) - (columns * slot) / 2 + (slot - thickness) / 2;
						return (
							<g key={`${index}-${chart.categories[index]}`}>
								{row.map((segment, column) => {
									if (!segment || segment.from === segment.to) return null;
									const cross = first + (stacked ? 0 : column * slot);
									const negative = segment.to < segment.from;
									const outermost =
										!stacked ||
										!row
											.slice(column + 1)
											.some((next) => next && next.from !== next.to && next.to < next.from === negative);
									const from = toValue(segment.from);
									const to = toValue(segment.to);
									// Trim the far end of inner segments to leave the gap,
									// unless that would erase the segment.
									const trim = outermost || Math.abs(to - from) <= MARK_GAP * 2 ? 0 : MARK_GAP;
									return (
										<React.Fragment key={series[column]?.key}>
											<path
												data-chart-bar=""
												d={barPath(
													from,
													to - Math.sign(to - from) * trim,
													cross,
													thickness,
													outermost ? 4 : 0,
													horizontal,
												)}
												fill={seriesHue(column)}
											/>
											{labeled ? renderValue(segment.to, cross + thickness / 2) : null}
										</React.Fragment>
									);
								})}
							</g>
						);
					})}
				</>
			)}
		/>
	);
}

/**
 * Lines with markers, shared by the line and area charts.
 * @returns SVG elements
 */
function ChartLines({
	points,
	step,
	active,
}: {
	/** Points by series, then by category. */
	points: (Point | null)[][];
	step: number;
	active: number | null;
}) {
	return (
		<>
			{points.map((line, column) => {
				const lastIndex = line.reduce((last, point, index) => (point ? index : last), -1);
				return (
					<g key={column}>
						<path
							data-chart-line=""
							d={linePath(line)}
							fill="none"
							stroke={seriesHue(column)}
							strokeWidth={2}
							strokeLinecap="round"
							strokeLinejoin="round"
							// Past six series the hues repeat, so the second round is dashed.
							strokeDasharray={column >= HUE_ORDER.length ? "6 4" : undefined}
						/>
						{line.map((point, index) => {
							if (!point) return null;
							// A point with no neighbor has no line, so it always needs a marker.
							const alone = !line[index - 1] && !line[index + 1];
							const shown = step >= 28 || alone || index === lastIndex || index === active;
							return shown ? (
								<ChartMarker
									key={index}
									shape={column}
									x={point.x}
									y={point.y}
									hue={seriesHue(column)}
									radius={index === active ? 5.5 : 4}
								/>
							) : null;
						})}
					</g>
				);
			})}
		</>
	);
}

/**
 * Vertical line through the active category.
 * @returns An SVG line, or nothing without an active category
 */
function ChartCrosshair({ layout, active }: { layout: CartesianLayout; active: number | null }) {
	if (active === null) return null;
	const x = layout.bands.center(active);
	return (
		<line
			x1={x}
			x2={x}
			y1={layout.plot.top}
			y2={layout.plot.bottom}
			strokeWidth={1}
			className="stroke-muted-foreground"
		/>
	);
}

/**
 * Shows change over an ordered axis, usually time.
 * @example
 * ```tsx
 * <LineChart
 *   label="Response time"
 *   data={[{ day: "Mon", p95: 212 }, { day: "Tue", p95: 198 }]}
 *   categoryKey="day"
 *   series={[{ key: "p95", label: "95th percentile" }]}
 * />
 * ```
 * @returns A figure with the chart and its data table.
 */
function LineChart<T extends object>({ includeZero = true, ...props }: LineChartProps<T>) {
	const { data: _data, categoryKey: _categoryKey, series, height = 280, valueFormat, ...base } = props;
	const [plotRef, width] = usePlotWidth();
	const chart = readCartesianData(props);
	const layout = layoutCartesian({
		categories: chart.categories,
		values: chart.matrix.flatMap((row) => row.filter((value) => value !== null)),
		includeZero,
		horizontal: false,
		width,
		height,
		labelRoom: 0,
		valueFormat,
		locale: chart.locale,
	});
	const { bands, toValue, plot } = layout;
	const points = series.map((_, column) =>
		chart.matrix.map((row, index) => {
			const value = row[column] ?? null;
			return value === null ? null : { x: bands.center(index), y: toValue(value) };
		}),
	);

	return (
		<ChartFrame
			base={base}
			width={width}
			height={height}
			plotRef={plotRef}
			count={chart.count}
			legend={chart.legend(true)}
			table={chart.table}
			locate={(point) => bands.indexAt(point.x)}
			describe={(index) =>
				chart.describe(index, { x: bands.center(index), y: (plot.top + plot.bottom) / 2 })
			}
			draw={(active) => (
				<>
					<ChartAxes layout={layout} categories={chart.categories} horizontal={false} width={width} />
					<ChartCrosshair layout={layout} active={active} />
					<ChartLines points={points} step={bands.step} active={active} />
				</>
			)}
		/>
	);
}

/**
 * Shows volume over an ordered axis, with series overlaid or stacked.
 * @example
 * ```tsx
 * <AreaChart
 *   stacked
 *   label="Traffic by source"
 *   data={[{ week: "W1", direct: 120, search: 340 }, { week: "W2", direct: 150, search: 390 }]}
 *   categoryKey="week"
 *   series={[{ key: "direct", label: "Direct" }, { key: "search", label: "Search" }]}
 * />
 * ```
 * @returns A figure with the chart and its data table.
 */
function AreaChart<T extends object>({ stacked = false, ...props }: AreaChartProps<T>) {
	const { data: _data, categoryKey: _categoryKey, series, height = 280, valueFormat, ...base } = props;
	const [plotRef, width] = usePlotWidth();
	const chart = readCartesianData(props);
	// A gap in one layer would tear the ones above it, so stacks read it as zero.
	const segments = chart.matrix.map((row) =>
		stacked
			? stackValues(row.map((value) => value ?? 0))
			: row.map((value) => (value === null ? null : { from: 0, to: value })),
	);
	const layout = layoutCartesian({
		categories: chart.categories,
		values: segments.flatMap((row) => row.flatMap((segment) => (segment ? [segment.to] : []))),
		includeZero: true,
		horizontal: false,
		width,
		height,
		labelRoom: 0,
		valueFormat,
		locale: chart.locale,
	});
	const { bands, toValue, plot } = layout;
	/**
	 * Place one edge of every area.
	 * @param edge - The outer edge or the inner one
	 * @returns Points by series, then by category
	 */
	const edgePoints = (edge: "from" | "to"): (Point | null)[][] =>
		series.map((_, column) =>
			segments.map((row, index) => {
				const segment = row[column];
				return segment ? { x: bands.center(index), y: toValue(segment[edge]) } : null;
			}),
		);
	const outer = edgePoints("to");
	const inner = edgePoints("from");

	return (
		<ChartFrame
			base={base}
			width={width}
			height={height}
			plotRef={plotRef}
			count={chart.count}
			legend={chart.legend(true)}
			table={chart.table}
			locate={(point) => bands.indexAt(point.x)}
			describe={(index) =>
				chart.describe(index, { x: bands.center(index), y: (plot.top + plot.bottom) / 2 })
			}
			draw={(active) => (
				<>
					<ChartAxes layout={layout} categories={chart.categories} horizontal={false} width={width} />
					{outer.map((edge, column) => (
						<path
							key={series[column]?.key}
							data-chart-area=""
							d={areaPath(edge, inner[column] ?? [])}
							fill={seriesHue(column)}
							fillOpacity={stacked ? 0.35 : 0.14}
						/>
					))}
					<ChartCrosshair layout={layout} active={active} />
					<ChartLines points={outer} step={bands.step} active={active} />
				</>
			)}
		/>
	);
}

/**
 * Shows shares of one whole, for six slices or fewer. The legend carries
 * every value, so nothing depends on judging angles.
 * @example
 * ```tsx
 * <PieChart
 *   donut
 *   label="Plan mix"
 *   data={[{ plan: "Free", seats: 620 }, { plan: "Team", seats: 280 }]}
 *   categoryKey="plan"
 *   valueKey="seats"
 * />
 * ```
 * @returns A figure with the chart and its data table.
 */
function PieChart<T extends object>({
	data,
	categoryKey,
	valueKey,
	donut = false,
	centerLabel,
	valueLabel = "Value",
	negativeText = "Negative values have no share and are not drawn.",
	...base
}: PieChartProps<T>) {
	const { height = 240, valueFormat, locale = "en-US", categoryLabel = "Category" } = base;
	const [plotRef, width] = usePlotWidth();
	const formatter = new Intl.NumberFormat(locale, valueFormat);
	const share = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
	const names = data.map((row) => String(row[categoryKey] ?? ""));
	const values = data.map((row) => readNumber(row, valueKey));
	const slices = pieSlices(values);

	const side = Math.min(width, height);
	const center = side / 2;
	const outer = Math.max(1, center - 4);
	const inner = donut ? outer * 0.64 : 0;
	const left = (width - side) / 2;
	const top = (height - side) / 2;
	const fractions = new Map(slices.map(({ index, fraction }) => [index, fraction]));
	const valueText = (value: number | null): string => (value === null ? "–" : formatter.format(value));

	/**
	 * Find the slice at a point.
	 * @param point - A point in the plot
	 * @returns The position of the slice, or null outside the ring
	 */
	function locate(point: Point): number | null {
		const dx = point.x - left - center;
		const dy = point.y - top - center;
		const distance = Math.hypot(dx, dy);
		if (distance > outer || distance < inner) return null;
		const angle = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
		const found = slices.findIndex(({ start, end }) => angle >= start && angle < end);
		return found === -1 ? null : found;
	}

	return (
		<ChartFrame
			base={base}
			width={width}
			height={height}
			plotRef={plotRef}
			count={slices.length}
			legend={slices.map(({ index, value, fraction }) => ({
				key: `${index}-${names[index]}`,
				label: names[index] ?? "",
				hue: seriesHue(index),
				marker: null,
				value: `${formatter.format(value)} (${share.format(fraction)})`,
			}))}
			table={{
				head: [categoryLabel, valueLabel, "%"],
				rows: names.map((name, index) => ({
					key: `${index}-${name}`,
					cells: [name, valueText(values[index] ?? null), share.format(fractions.get(index) ?? 0)],
				})),
			}}
			note={
				values.some((value) => value !== null && value < 0)
					? negativeText
					: undefined
			}
			locate={locate}
			describe={(position) => {
				const slice = slices[position];
				if (!slice) return { title: "", rows: [], anchor: { x: 0, y: 0 } };
				// With room beside the pie, the tooltip goes outward and covers no slice.
				const outward = left >= 120;
				const angle = (slice.start + slice.end) / 2;
				const middle = polarPoint(center, outward ? outer : (outer + inner) / 2, angle);
				return {
					side: outward ? (angle > Math.PI ? "left" : "right") : undefined,
					title: names[slice.index] ?? "",
					anchor: { x: left + middle.x, y: top + middle.y },
					rows: [
						{
							key: "value",
							label: share.format(slice.fraction),
							value: formatter.format(slice.value),
							hue: seriesHue(slice.index),
						},
					],
				};
			}}
			draw={(active) => (
				<g transform={`translate(${left} ${top})`}>
					{slices.map((slice, position) => (
						<path
							key={slice.index}
							data-chart-slice=""
							d={arcPath(
								center,
								inner,
								position === active ? outer + 4 : outer,
								slice.start,
								slice.end,
								MARK_GAP,
							)}
							fillRule="evenodd"
							fill={seriesHue(slice.index)}
						/>
					))}
				</g>
			)}
			overlay={
				donut && centerLabel ? (
					<div
						className="pointer-events-none absolute flex flex-col items-center justify-center text-center"
						style={{
							left: `${((left + center - inner * 0.8) / width) * 100}%`,
							width: `${((inner * 1.6) / width) * 100}%`,
							top: 0,
							height,
						}}
					>
						{centerLabel}
					</div>
				) : null
			}
		/>
	);
}

export { AreaChart, BarChart, LineChart, PieChart };
