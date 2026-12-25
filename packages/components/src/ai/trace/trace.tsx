"use client";

import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";

/** What a span did. Drives its icon and the hue of its bar. */
export type TraceSpanKind = "agent" | "model" | "tool" | "retrieval" | "step";

/**
 * Lifecycle of a span. Same words as the `state` of `ToolCall` and `Task`,
 * so one mapping from your backend feeds all three.
 */
export type TraceSpanState = "pending" | "running" | "result" | "error";

/** One timed piece of work in an agent run. Spans nest through `children`. */
export interface TraceSpan {
	/** Unique in the whole trace. Used as the React key and to track collapsing. */
	id: string;
	/** Short name of the work, e.g. `searchDocs` or `Draft answer`. */
	name: string;
	/** What the span did. Defaults to `"step"`. */
	kind?: TraceSpanKind;
	/** Lifecycle. Defaults to `"result"`. */
	state?: TraceSpanState;
	/** Milliseconds between the start of the run and the start of this span. */
	startMs: number;
	/** How long the span took, in milliseconds. Leave out while it is running. */
	durationMs?: number;
	/** Extra detail shown under the name: arguments, token count, error message. */
	detail?: React.ReactNode;
	/** Work done inside this span. */
	children?: TraceSpan[];
}

/** Texts that the trace writes on its own. Replace them to translate it. */
export interface TraceLabels {
	/** Name of each kind of span, for screen readers. */
	kinds: Record<TraceSpanKind, string>;
	/** Number of spans in the header. */
	count: (spans: number) => string;
	/** Number of failed spans in the header. */
	failures: (errors: number) => string;
	/** A span that has not started. */
	pending: string;
	/** A running span without a duration. */
	running: string;
	/** For screen readers, after the duration of a span that still runs. */
	runningSoFar: string;
	/** A failed span. Its duration follows. */
	failed: string;
	/** A finished span without a duration. */
	done: string;
	/** For screen readers, after the duration. */
	startedAt: (time: string) => string;
	/** Name of the list of spans inside another span. */
	inside: (name: string) => string;
}

/** Props of {@link Trace}. */
export interface TraceProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Top-level spans, usually one per run. */
	spans: TraceSpan[];
	/** Name of the trace: shown in the header and read as the name of the list. Defaults to "Trace". */
	label?: string;
	/** Length of the time axis in milliseconds. Defaults to the end of the last span. */
	totalMs?: number;
	/** Ids of the collapsed spans. Pass together with `onCollapsedIdsChange` to control them. */
	collapsedIds?: readonly string[];
	/** Ids collapsed at first when uncontrolled. Everything is open by default. */
	defaultCollapsedIds?: readonly string[];
	/** Called with the new list when a span is collapsed or expanded. */
	onCollapsedIdsChange?: (ids: string[]) => void;
	/** Replacement texts for translation. */
	labels?: Partial<TraceLabels>;
}

const KIND: Record<TraceSpanKind, { hue: string; path: string }> = {
	agent: { hue: pickChartHue(4), path: "M8 2v2M4 6h8v6H4zM6.5 9h.01M9.5 9h.01" },
	model: { hue: pickChartHue(2), path: "M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z" },
	tool: { hue: pickChartHue(1), path: "M10.5 2.5a3 3 0 0 0-3 4L2.5 11.5l2 2 5-5a3 3 0 0 0 4-3l-2 1-1.5-1.5z" },
	retrieval: { hue: pickChartHue(3), path: "M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.5 10.5L14 14" },
	step: { hue: pickChartHue(0), path: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" },
};

const DEFAULT_LABELS: TraceLabels = {
	kinds: { agent: "Agent", model: "Model call", tool: "Tool call", retrieval: "Retrieval", step: "Step" },
	count: (spans) => `${spans} ${spans === 1 ? "span" : "spans"}`,
	failures: (errors) => `${errors} failed`,
	pending: "Pending",
	running: "Running",
	runningSoFar: "so far, running",
	failed: "Failed",
	done: "Done",
	startedAt: (time) => `started at ${time}`,
	inside: (name) => `Inside ${name}`,
};

/**
 * Reads the kind of a span. Traces come from a backend, which may know kinds
 * this component does not.
 * @returns The kind, or `"step"` when it is missing or unknown.
 */
function readKind(kind: TraceSpanKind | undefined): TraceSpanKind {
	return kind !== undefined && Object.hasOwn(KIND, kind) ? kind : "step";
}

const NO_IDS: readonly string[] = [];

/**
 * Reads a time as a finite, non-negative number so bad data can't break the layout.
 * @returns The time, or 0 when it is unusable.
 */
function safeMs(value: number | undefined): number {
	return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Formats milliseconds as `120ms`, `1.2s` or `2m 05s`.
 * @returns Text such as `1.2s`.
 */
function formatMs(value: number): string {
	const ms = Math.round(safeMs(value));
	if (ms < 1000) return `${ms}ms`;
	if (ms < 59_950) return `${(ms / 1000).toFixed(1)}s`;
	const seconds = Math.round(ms / 1000);
	return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

/**
 * Totals over a whole tree of spans.
 * @returns The end of the last span, and how many spans ran and failed.
 */
function measure(spans: readonly TraceSpan[]): { end: number; count: number; errors: number } {
	const totals = { end: 0, count: 0, errors: 0 };
	for (const span of spans) {
		const inner = measure(span.children ?? []);
		totals.end = Math.max(totals.end, safeMs(span.startMs) + safeMs(span.durationMs), inner.end);
		totals.count += 1 + inner.count;
		totals.errors += (span.state === "error" ? 1 : 0) + inner.errors;
	}
	return totals;
}

/**
 * Nested, timed spans of one agent run, drawn as a waterfall. Shows where the
 * time went, what ran inside what, and which span failed.
 *
 * `Plan` is what the agent intends to do, `Task` is the checklist of what it
 * is doing, `ToolCall` is the input and output of one call. `Trace` is the
 * timing of all of it, for debugging a run.
 * @example
 * <Trace
 *   label="Support run"
 *   spans={[
 *     {
 *       id: "run", name: "Answer ticket", kind: "agent", startMs: 0, durationMs: 2400,
 *       children: [
 *         { id: "search", name: "searchDocs", kind: "tool", startMs: 100, durationMs: 600 },
 *         { id: "draft", name: "Draft answer", kind: "model", startMs: 700, durationMs: 1700 },
 *       ],
 *     },
 *   ]}
 * />
 * @returns A header with the totals and a nested list of spans.
 */
function Trace({
	spans,
	label = "Trace",
	totalMs,
	collapsedIds,
	defaultCollapsedIds = NO_IDS,
	onCollapsedIdsChange,
	labels: labelsProp,
	className,
	ref,
	...props
}: TraceProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const [internalIds, setInternalIds] = React.useState(defaultCollapsedIds);
	const collapsed = collapsedIds ?? internalIds;
	const { end, count, errors } = measure(spans);
	const total = Math.max(end, safeMs(totalMs));

	const toggle = (id: string) => {
		const next = collapsed.includes(id) ? collapsed.filter((other) => other !== id) : [...collapsed, id];
		if (collapsedIds === undefined) setInternalIds(next);
		onCollapsedIdsChange?.(next);
	};

	return (
		<div
			ref={ref}
			className={cn("overflow-hidden rounded-md border border-border bg-card text-sm text-card-foreground", className)}
			{...props}
		>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-foreground/[0.08] px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]">
				<span className="font-medium">{label}</span>
				<span className="text-xs tabular-nums text-muted-foreground">
					{labels.count(count)}
					{errors > 0 ? <span className="text-destructive"> · {labels.failures(errors)}</span> : null} · {formatMs(total)}
				</span>
			</div>
			<ul aria-label={label} className="m-0 list-none p-[var(--space-1,0.25rem)]">
				{spans.map((span) => (
					<TraceRow key={span.id} span={span} depth={0} total={total} collapsed={collapsed} labels={labels} onToggle={toggle} />
				))}
			</ul>
		</div>
	);
}

interface TraceRowProps {
	span: TraceSpan;
	depth: number;
	total: number;
	collapsed: readonly string[];
	labels: TraceLabels;
	onToggle: (id: string) => void;
}

/**
 * One span: its row, its detail and the spans inside it.
 * @returns A list item.
 */
function TraceRow({ span, depth, total, collapsed, labels, onToggle }: TraceRowProps) {
	const contentId = React.useId();
	const { name, state = "result", detail } = span;
	// Some backends send null for an empty list.
	const children = span.children ?? [];
	const kind = readKind(span.kind);
	const hasDetail = detail !== undefined && detail !== null && detail !== false && detail !== "";
	const expandable = children.length > 0 || hasDetail;
	const open = !collapsed.includes(span.id);
	const indent = { paddingInlineStart: `${depth * 1.25}rem` };

	const title = (
		<>
			<Chevron open={open} hidden={!expandable} />
			<KindIcon kind={kind} />
			<span className="sr-only">{labels.kinds[kind]}: </span>
			<span className={cn("truncate font-medium", state === "error" && "text-destructive")} title={name}>
				{name}
			</span>
		</>
	);
	const titleClass = "flex min-h-7 min-w-0 max-w-full items-center gap-1.5 rounded-sm px-1 text-start";

	return (
		<li data-state={state} className="before:content-none">
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-sm px-1 py-0.5 hover:bg-foreground/[0.04] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem]">
				<div className="min-w-0" style={indent}>
					{expandable ? (
						<button
							type="button"
							aria-expanded={open}
							aria-controls={open ? contentId : undefined}
							onClick={() => onToggle(span.id)}
							className={cn(
								titleClass,
								"cursor-pointer transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-foreground/[0.06] active:scale-[0.98] motion-reduce:transition-none",
								"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							)}
						>
							{title}
						</button>
					) : (
						<div className={titleClass}>{title}</div>
					)}
				</div>
				<SpanBar span={span} total={total} />
				<SpanTiming span={span} labels={labels} />
			</div>
			{expandable && open ? (
				<div id={contentId}>
					{hasDetail ? (
						<div className="px-1 pb-1.5" style={indent}>
							<div className="break-words ps-11 text-xs text-muted-foreground">{detail}</div>
						</div>
					) : null}
					{children.length > 0 ? (
						<ul aria-label={labels.inside(name)} className="m-0 list-none p-0">
							{children.map((child) => (
								<TraceRow
									key={child.id}
									span={child}
									depth={depth + 1}
									total={total}
									collapsed={collapsed}
									labels={labels}
									onToggle={onToggle}
								/>
							))}
						</ul>
					) : null}
				</div>
			) : null}
		</li>
	);
}

/**
 * The span's place on the shared time axis. Decorative: `SpanTiming` says it in words.
 * @returns A track with the bar on it.
 */
function SpanBar({ span, total }: { span: TraceSpan; total: number }) {
	const { state = "result" } = span;
	const start = safeMs(span.startMs);
	// A running span has no end yet, so it reaches the end of the axis.
	const length = state === "running" && span.durationMs === undefined ? Math.max(0, total - start) : safeMs(span.durationMs);
	const percent = (ms: number) => (total > 0 ? (ms / total) * 100 : 0);

	return (
		<div aria-hidden="true" className="relative hidden h-2 rounded-full bg-foreground/[0.06] sm:block">
			{state === "pending" ? null : (
				<div
					data-trace-bar=""
					className={cn(
						"absolute inset-y-0 min-w-0.5 rounded-full",
						state === "running" && "motion-safe:animate-pulse",
						state === "error" && "bg-destructive",
					)}
					style={{
						// Keeps a very short span at the end of the run inside the track.
						insetInlineStart: `min(${percent(start)}%, calc(100% - 2px))`,
						width: `${percent(length)}%`,
						...(state === "error" ? {} : { backgroundColor: KIND[readKind(span.kind)].hue }),
					}}
				/>
			)}
		</div>
	);
}

/**
 * State and duration of a span, with its start for screen readers.
 * @returns A line of text.
 */
function SpanTiming({ span, labels }: { span: TraceSpan; labels: TraceLabels }) {
	const { state = "result", durationMs } = span;
	const duration = durationMs === undefined ? null : formatMs(durationMs);
	return (
		<span className="text-end text-xs tabular-nums text-muted-foreground">
			{state === "pending" ? labels.pending : null}
			{state === "running" ? <span className="text-foreground">{duration ?? labels.running}</span> : null}
			{state === "running" && duration !== null ? <span className="sr-only"> {labels.runningSoFar}</span> : null}
			{state === "error" ? <span className="text-destructive">{[labels.failed, duration].filter(Boolean).join(" ")}</span> : null}
			{state === "result" ? (duration ?? labels.done) : null}
			{state === "pending" ? null : <span className="sr-only">, {labels.startedAt(formatMs(span.startMs))}</span>}
		</span>
	);
}

/**
 * Icon for the kind of a span. The row also says the kind in words.
 * @returns A decorative icon.
 */
function KindIcon({ kind }: { kind: TraceSpanKind }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-3.5 shrink-0 text-muted-foreground"
		>
			<path d={KIND[kind].path} />
		</svg>
	);
}

/**
 * Shows whether a span is open. Invisible, but still taking space, when there is nothing inside.
 * @returns A decorative icon.
 */
function Chevron({ open, hidden }: { open: boolean; hidden: boolean }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn(
				"size-3 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				open ? "rotate-90" : "rtl:rotate-180",
				hidden && "invisible",
			)}
		>
			<path d="M6 4l4 4-4 4" />
		</svg>
	);
}

export { Trace };
