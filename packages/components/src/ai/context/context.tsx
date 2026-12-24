import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";

/** One part of the used tokens, such as the system prompt or the tool definitions. */
export interface ContextMeterSegment {
	/** Unique id, used as the React key. */
	id: string;
	/** Name shown in the legend. */
	label: string;
	/** Tokens this part takes. */
	tokens: number;
}

/** Texts that the meter writes on its own. Replace them to translate it. */
export interface ContextMeterLabels {
	/** The numbers beside the name. `used` is already styled, so place it as it is. */
	usage: (used: React.ReactNode, max: string) => React.ReactNode;
	/** What screen readers hear as the value, without the level. */
	valueText: (used: string, max: string, percent: string) => string;
	/** Level from `warningAt`. */
	warning: string;
	/** Level from `dangerAt`. */
	danger: string;
	/** Level above `max`. */
	over: string;
	/** Name of the legend. Receives `label`. */
	parts: (label: string) => string;
	/** Text before the cost. */
	cost: string;
}

/** Props of {@link ContextMeter}. */
export interface ContextMeterProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Tokens in the context now. May go over `max`: the real number is still shown. */
	used: number;
	/** Size of the model's context window, in tokens. */
	max: number;
	/** What fills the context. Draws one color per part and a legend. The parts should add up to `used`. */
	segments?: ContextMeterSegment[];
	/** Cost so far, in units of `currency`. */
	cost?: number;
	/** ISO 4217 code of `cost`. Defaults to `"USD"`. */
	currency?: string;
	/** Locale for numbers and money. Fixed to `"en-US"` by default so the server and the browser agree. */
	locale?: string;
	/** Name of the meter. Defaults to `"Context window"`. */
	label?: string;
	/** Share of the window (0 to 1) from which it reads "Filling up". Defaults to 0.75. */
	warningAt?: number;
	/** Share of the window (0 to 1) from which it reads "Almost full". Defaults to 0.9. */
	dangerAt?: number;
	/** Replacement texts for translation. */
	labels?: Partial<ContextMeterLabels>;
}

/**
 * Reads a number as finite and non-negative so bad data can't break the layout.
 * @returns The number, or 0 when it is unusable.
 */
function safeAmount(value: number): number {
	return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Whole percent, rounded down so 99.7% never reads as full.
 * @returns Text such as `23%`.
 */
function formatPercent(ratio: number): string {
	if (ratio > 0 && ratio < 0.01) return "<1%";
	// The small addition undoes binary rounding, where 0.29 * 100 is 28.999….
	return `${Math.floor(ratio * 100 + 1e-9)}%`;
}

/**
 * Money, with extra decimals for the fractions of a cent that one call costs.
 * @returns Text such as `$0.42`.
 */
function formatCost(cost: number, currency: string, locale: string): string {
	const amount = safeAmount(cost);
	const money = (value: number, digits?: number) =>
		new Intl.NumberFormat(locale, {
			style: "currency",
			currency,
			...(digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
		}).format(value);
	if (amount > 0 && amount < 0.0001) return `<${money(0.0001, 4)}`;
	return amount > 0 && amount < 0.01 ? money(amount, 4) : money(amount);
}

type Level = "ok" | "warning" | "danger" | "over";

const LEVEL_BAR: Record<Level, string> = {
	ok: "bg-primary",
	warning: "bg-[hsl(var(--chart-4,var(--primary)))]",
	danger: "bg-destructive",
	over: "bg-destructive",
};

const DEFAULT_LABELS: ContextMeterLabels = {
	usage: (used, max) => (
		<>
			{used} of {max} tokens
		</>
	),
	valueText: (used, max, percent) => `${used} of ${max} tokens, ${percent} used`,
	warning: "Filling up",
	danger: "Almost full",
	over: "Over the limit",
	parts: (label) => `${label} by part`,
	cost: "Cost so far",
};

/**
 * How much of a model's context window is used, what fills it, and what it
 * has cost so far. Renders on the server.
 *
 * Named `ContextMeter` because `Context` reads as a React context.
 * @example
 * <ContextMeter used={47_000} max={200_000} cost={0.42} />
 * @returns The numbers, a meter, and a legend when there are segments.
 */
function ContextMeter({
	used,
	max,
	segments,
	cost,
	currency = "USD",
	locale = "en-US",
	label = "Context window",
	warningAt = 0.75,
	dangerAt = 0.9,
	labels: labelsProp,
	className,
	ref,
	...props
}: ContextMeterProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const limit = Math.max(1, safeAmount(max));
	const tokens = safeAmount(used);
	const ratio = tokens / limit;
	const level: Level = ratio > 1 ? "over" : ratio >= dangerAt ? "danger" : ratio >= warningAt ? "warning" : "ok";
	const note = level === "ok" ? null : labels[level];
	const parts = (segments ?? []).filter((segment) => safeAmount(segment.tokens) > 0);

	const full = new Intl.NumberFormat(locale);
	const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
	const percent = formatPercent(ratio);
	const valueText = labels.valueText(full.format(tokens), full.format(limit), percent) + (note ? `. ${note}` : "");

	return (
		<div ref={ref} data-level={level} className={cn("flex w-full flex-col gap-1.5 text-xs", className)} {...props}>
			<div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
				<span className="font-medium text-foreground">
					{label}
					{note ? (
						<span className={cn("ms-2 font-normal", level === "warning" ? "text-foreground" : "text-destructive")}>
							{note}
						</span>
					) : null}
				</span>
				<span className="tabular-nums text-muted-foreground">
					{labels.usage(<span className="font-medium text-foreground">{compact.format(tokens)}</span>, compact.format(limit))} · {percent}
				</span>
			</div>
			<div
				role="meter"
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={limit}
				aria-valuenow={Math.min(tokens, limit)}
				aria-valuetext={valueText}
				className="flex h-2 w-full overflow-hidden rounded-full border border-foreground/[0.08] bg-secondary"
			>
				{parts.length > 0 ? (
					parts.map((segment, index) => (
						<span
							key={segment.id}
							data-segment={segment.id}
							className="h-full min-w-px shrink-0 border-e border-background transition-all duration-500 ease-out last:border-e-0 motion-reduce:transition-none"
							style={{ width: `${(safeAmount(segment.tokens) / limit) * 100}%`, backgroundColor: pickChartHue(index) }}
						/>
					))
				) : (
					<span
						className={cn("h-full transition-all duration-500 ease-out motion-reduce:transition-none", LEVEL_BAR[level])}
						style={{ width: `${Math.min(1, ratio) * 100}%` }}
					/>
				)}
			</div>
			{parts.length > 0 ? (
				<ul aria-label={labels.parts(label)} className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
					{parts.map((segment, index) => (
						<li key={segment.id} className="flex items-center gap-1.5 text-muted-foreground before:content-none">
							<span aria-hidden="true" className="size-2 rounded-[2px]" style={{ backgroundColor: pickChartHue(index) }} />
							{segment.label}{" "}
							<span className="tabular-nums text-foreground">{compact.format(safeAmount(segment.tokens))}</span>
						</li>
					))}
				</ul>
			) : null}
			{cost === undefined ? null : (
				<div className="text-muted-foreground">
					{labels.cost} <span className="tabular-nums text-foreground">{formatCost(cost, currency, locale)}</span>
				</div>
			)}
		</div>
	);
}

export { ContextMeter };
