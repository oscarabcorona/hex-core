"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * Events plotted along a horizontal time axis. Pure SVG; no heavy peer
 * dependency. Distinct from the existing `<Timeline>` component in
 * `components/timeline` — that one is an event-list with vertical
 * status markers; this one is a CHART with a real time axis where
 * spacing reflects elapsed time.
 *
 * Use TimeAxis when the *gap between events* is the message (release
 * cadence, incident frequency, sparse-then-dense patterns). Use
 * Timeline when the order of events is the message but the absolute
 * dates are secondary.
 *
 * @example
 * <TimeAxis
 *   events={[
 *     { id: "v1", label: "v1.0", date: "2025-01-15" },
 *     { id: "v2", label: "v2.0", date: "2025-04-20" },
 *     { id: "v3", label: "v3.0", date: "2025-09-10" },
 *   ]}
 * />
 */
export type TimeAxisEvent = {
	id: string;
	label: string;
	/** Accepts Date, ISO string, or epoch ms. */
	date: Date | string | number;
	/** Optional category — each category gets its own rows. */
	category?: string;
};

// `start` and `end` collide with SVG's `<animate start=...>` / `<set end=...>`
// animation attributes (their value type is string|number, not Date). Omit
// both from the inherited SVG attributes so consumers can pass Date values
// freely without a type collision.
export interface TimeAxisProps
	extends Omit<React.SVGAttributes<SVGSVGElement>, "children" | "start" | "end"> {
	/** Events to plot. Order doesn't matter — positions come from `date`. */
	events: TimeAxisEvent[];
	/** Optional explicit axis start. Auto-derived from `events` if omitted. */
	start?: Date | string | number;
	/** Optional explicit axis end. Auto-derived from `events` if omitted. */
	end?: Date | string | number;
	/** Pixel width of the rendered SVG. Default 720. */
	width?: number;
	/** Pixel height of the rendered SVG. Default 200. */
	height?: number;
	/** Number of axis ticks to show. Default 6. */
	tickCount?: number;
	/** Fired when an event is clicked. */
	onEventClick?: (event: TimeAxisEvent) => void;
}

interface LaidOutEvent {
	event: TimeAxisEvent;
	x: number;
	y: number;
	rowIndex: number;
	/** The label, shortened when neither side has room for all of it. */
	label: string;
	/** Which side of the marker the label is on. */
	side: "left" | "right";
}

interface AxisTick {
	x: number;
	label: string;
}

function TimeAxis({
	events,
	start,
	end,
	width = 720,
	height = 200,
	tickCount = 6,
	onEventClick,
	className,
	...rest
}: TimeAxisProps) {
	const laidOut = React.useMemo(
		() => layout(events, start, end, width, height, tickCount),
		[events, start, end, width, height, tickCount],
	);

	const desc =
		laidOut.events.length === 0
			? "Empty time axis"
			: `Time axis with ${laidOut.events.length} event${laidOut.events.length === 1 ? "" : "s"}, range ${laidOut.startLabel} to ${laidOut.endLabel}`;

	return (
		<svg
			{...rest}
			data-hex-time-axis
			// role="img" would hide the buttons inside it.
			role={onEventClick ? "group" : "img"}
			width={width}
			height={height}
			viewBox={`0 0 ${width} ${height}`}
			className={cn("block", className)}
		>
			<title>Time axis</title>
			<desc>{desc}</desc>
			{/* Baseline + ticks */}
			<g data-hex-time-axis-axis>
				<line
					x1={laidOut.axisLeft}
					x2={laidOut.axisRight}
					y1={laidOut.axisY}
					y2={laidOut.axisY}
					stroke="hsl(var(--muted-foreground))"
					strokeWidth={1}
				/>
				{laidOut.ticks.map((tick, i) => (
					<g key={`tick-${i}`} data-hex-time-axis-tick>
						<line
							x1={tick.x}
							x2={tick.x}
							y1={laidOut.axisY - 4}
							y2={laidOut.axisY + 4}
							stroke="hsl(var(--muted-foreground))"
							strokeWidth={1}
						/>
						<text
							x={tick.x}
							y={laidOut.axisY + 18}
							textAnchor="middle"
							fontSize={10}
							fill="hsl(var(--muted-foreground))"
						>
							{tick.label}
						</text>
					</g>
				))}
			</g>
			<g data-hex-time-axis-events>
				{laidOut.events.map((e) => {
					const interactive = Boolean(onEventClick);
					const handleActivate = () => onEventClick?.(e.event);
					return (
						<g
							key={e.event.id}
							data-hex-time-axis-event
							data-row={e.rowIndex}
							className={interactive ? "focus-visible:outline-2 focus-visible:outline-ring" : undefined}
							role={interactive ? "button" : undefined}
							tabIndex={interactive ? 0 : undefined}
							aria-label={interactive ? `${e.event.label} on ${formatDate(toDate(e.event.date))}` : undefined}
							style={interactive ? { cursor: "pointer" } : undefined}
							onClick={interactive ? handleActivate : undefined}
							onKeyDown={interactive ? (k) => activateOnKey(k, handleActivate) : undefined}
						>
							{/* Connector from event marker to baseline */}
							<line
								x1={e.x}
								x2={e.x}
								y1={e.y}
								y2={laidOut.axisY}
								stroke="hsl(var(--muted-foreground))"
								strokeOpacity={0.65}
								strokeWidth={1}
							/>
							<circle
								cx={e.x}
								cy={e.y}
								r={5}
								fill="hsl(var(--primary))"
								stroke="hsl(var(--background))"
								strokeWidth={2}
							/>
							<text
								x={e.side === "right" ? e.x + 8 : e.x - 8}
								textAnchor={e.side === "right" ? "start" : "end"}
								y={e.y + 4}
								fontSize={11}
								fill="hsl(var(--foreground))"
								style={{ paintOrder: "stroke", pointerEvents: "none" }}
								stroke="hsl(var(--background))"
								strokeWidth={3}
								strokeLinejoin="round"
							>
								{e.label !== e.event.label ? <title>{e.event.label}</title> : null}
								{e.label}
							</text>
						</g>
					);
				})}
			</g>
		</svg>
	);
}

/** Rough width of one label character. */
const CHAR_PX = 6;

function layout(
	events: TimeAxisEvent[],
	start: Date | string | number | undefined,
	end: Date | string | number | undefined,
	width: number,
	height: number,
	tickCount: number,
): {
	events: LaidOutEvent[];
	ticks: AxisTick[];
	axisY: number;
	axisLeft: number;
	axisRight: number;
	startLabel: string;
	endLabel: string;
} {
	const margin = 32;
	const axisLeft = margin;
	const axisRight = width - margin;
	const axisY = height - 40;
	const usableWidth = axisRight - axisLeft;

	// Drop events whose date doesn't parse — `new Date("garbage")` returns
	// NaN, which would propagate through `Math.min/max` and produce NaN
	// x-coordinates that crash some SVG renderers and noise up dev
	// consoles. Skip silently; downstream components can still inspect
	// the unrendered ids if they want to surface validation errors.
	const validEvents = events.filter((e) => Number.isFinite(toDate(e.date).getTime()));

	if (validEvents.length === 0) {
		return {
			events: [],
			ticks: [],
			axisY,
			axisLeft,
			axisRight,
			startLabel: "—",
			endLabel: "—",
		};
	}

	const dates = validEvents.map((e) => toDate(e.date).getTime());
	const explicitMin = start != null ? toDate(start).getTime() : NaN;
	const explicitMax = end != null ? toDate(end).getTime() : NaN;
	let minTs = Number.isFinite(explicitMin) ? explicitMin : Math.min(...dates);
	let maxTs = Number.isFinite(explicitMax) ? explicitMax : Math.max(...dates);
	if (minTs > maxTs) {
		// Both given the wrong way round: swap. With only one bound, every event
		// is outside it and the range is just that moment.
		if (Number.isFinite(explicitMin) && Number.isFinite(explicitMax)) [minTs, maxTs] = [maxTs, minTs];
		else minTs = maxTs = Number.isFinite(explicitMin) ? explicitMin : explicitMax;
	}
	const span = Math.max(1, maxTs - minTs);

	const tToX = (t: number) => axisLeft + ((t - minTs) / span) * usableWidth;

	// Stack events in rows so markers and labels do not overlap. An event takes
	// the first row of its category with room for it.
	//
	// Tiebreaker on id: sorting by id second gives the same rows for events with
	// identical timestamps, whatever order they came in.
	const LABEL_GAP_PX = 8;
	const ROW_HEIGHT_PX = 22;
	// Cap rows so events never spill below the baseline. The first row
	// sits at y=24; remaining rows go in 22-px steps; clamp at axisY-10.
	const maxRows = Math.max(1, Math.floor((axisY - 10 - 24) / ROW_HEIGHT_PX) + 1);
	const categories = [...new Set(validEvents.map((e) => e.category ?? ""))];
	const rows: Array<{ category: string; taken: Array<[number, number]> }> = [];
	const placed = validEvents
		.map((event) => ({ event, t: toDate(event.date).getTime() }))
		.filter(({ t }) => t >= minTs && t <= maxTs)
		.sort((a, b) => a.t - b.t || a.event.id.localeCompare(b.event.id))
		.map(({ event, t }) => {
			const x = tToX(t);
			const roomRight = width - x - 12;
			const roomLeft = x - 12;
			const labelWidth = event.label.length * CHAR_PX;
			const side: LaidOutEvent["side"] = labelWidth <= roomRight || roomRight >= roomLeft ? "right" : "left";
			const label = truncate(event.label, Math.floor((side === "right" ? roomRight : roomLeft) / CHAR_PX));
			const reach = 8 + label.length * CHAR_PX;
			const from = side === "right" ? x - 5 : x - reach;
			const to = side === "right" ? x + reach : x + 5;
			const hasRoom = (row: (typeof rows)[number]) =>
				row.taken.every(([a, b]) => from >= b + LABEL_GAP_PX || to <= a - LABEL_GAP_PX);

			const category = event.category ?? "";
			let row = rows.find((r) => r.category === category && hasRoom(r));
			if (!row && rows.length < maxRows) {
				row = { category, taken: [] };
				rows.push(row);
			}
			// Out of rows: share one rather than draw below the baseline.
			row ??= rows.find(hasRoom) ?? rows.at(-1);
			row?.taken.push([from, to]);
			return { event, x, row, label, side };
		});
	rows.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
	const positioned: LaidOutEvent[] = placed.map(({ row, ...rest }) => {
		const rowIndex = row ? rows.indexOf(row) : 0;
		return { ...rest, y: 24 + rowIndex * ROW_HEIGHT_PX, rowIndex };
	});

	// Generate ticks then dedupe consecutive identical labels — at year-scale
	// or month-scale spans the formatter often emits the same string twice
	// (e.g. five ticks all in 2025 render as "2025" / "2025" / ...). Blanking
	// the duplicate keeps the gridline tick but drops the noisy repeat.
	const rawTicks: AxisTick[] = [];
	for (let i = 0; i < tickCount; i++) {
		const t = minTs + (i / Math.max(1, tickCount - 1)) * span;
		rawTicks.push({ x: tToX(t), label: formatTick(new Date(t), span) });
	}
	const ticks: AxisTick[] = rawTicks.map((t, i) => ({
		x: t.x,
		label: i > 0 && rawTicks[i - 1]?.label === t.label ? "" : t.label,
	}));

	return {
		events: positioned,
		ticks,
		axisY,
		axisLeft,
		axisRight,
		startLabel: formatDate(new Date(minTs)),
		endLabel: formatDate(new Date(maxTs)),
	};
}

function toDate(v: Date | string | number): Date {
	if (v instanceof Date) return v;
	if (typeof v === "number") return new Date(v);
	return new Date(v);
}

function formatDate(d: Date): string {
	if (Number.isNaN(d.getTime())) return "—";
	return d.toISOString().slice(0, 10);
}

function formatTick(d: Date, spanMs: number): string {
	if (Number.isNaN(d.getTime())) return "—";
	const ONE_DAY = 24 * 60 * 60 * 1000;
	if (spanMs <= 7 * ONE_DAY) {
		// short range — show day
		return d.toISOString().slice(0, 10);
	}
	if (spanMs <= 90 * ONE_DAY) {
		// up to ~3 months — show month-day so adjacent ticks stay distinct
		return d.toISOString().slice(5, 10);
	}
	if (spanMs <= 730 * ONE_DAY) {
		// up to ~2 years — show year-month
		return d.toISOString().slice(0, 7);
	}
	// long range — year only
	return String(d.getUTCFullYear());
}

function activateOnKey(e: React.KeyboardEvent, fn: () => void): void {
	if (e.key === "Enter" || e.key === " ") {
		e.preventDefault();
		fn();
	}
}

function truncate(s: string, max: number): string {
	if (s.length <= max) return s;
	return `${s.slice(0, Math.max(1, max - 1))}…`;
}

export { TimeAxis };
