import * as React from "react";
import { cn } from "../../lib/utils.js";

export interface UsageMeterProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** What is measured, e.g. "Spent this month". Also the accessible name. */
	label: string;
	/** Amount used so far. */
	value: number;
	/** The limit. */
	max: number;
	/** `value` as it should read, e.g. "$3.20". Defaults to the number. */
	valueText?: string;
	/** `max` as it should read, e.g. "$5.00". Defaults to the number. */
	maxText?: string;
	/** Word between the two amounts. Pass a translation when needed. */
	ofLabel?: string;
	/** Share of the limit (0–1) from which the meter warns. */
	warnAt?: number;
	/** Text shown from `warnAt` up to the limit. */
	warnLabel?: string;
	/** Text shown once the limit is reached. */
	limitLabel?: string;
	/** Line below the bar, e.g. what was saved or when the limit resets. */
	note?: React.ReactNode;
}

type MeterState = "ok" | "warn" | "limit";

/* Same warning token and fallback as Timeline, so a theme sets both at once. */
const FILL: Record<MeterState, string> = {
	ok: "bg-primary",
	warn: "bg-[var(--color-warning,oklch(0.78_0.16_82))]",
	limit: "bg-destructive",
};

/**
 * How much of a limit is used: money, credits, storage or seats. Unlike
 * `Progress`, which moves toward a goal, a full meter is bad news, so it warns
 * near the limit and says so in words as well as color.
 * @returns A labelled meter with the amounts in text.
 */
function UsageMeter({
	label,
	value,
	max,
	valueText = String(value),
	maxText = String(max),
	ofLabel = "of",
	warnAt = 0.8,
	warnLabel = "Near the limit",
	limitLabel = "Limit reached",
	note,
	className,
	...rest
}: UsageMeterProps) {
	const labelId = React.useId();
	// A limit of zero means nothing may be used, so it is reached from the start.
	const share = max > 0 ? Math.max(0, value / max) : 1;
	const state: MeterState = share >= 1 ? "limit" : share >= warnAt ? "warn" : "ok";
	const stateLabel = state === "limit" ? limitLabel : state === "warn" ? warnLabel : null;

	return (
		<div className={cn("flex w-full flex-col gap-2 text-sm", className)} {...rest}>
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<span id={labelId} className="font-medium text-foreground">
					{label}
				</span>
				<span className="tabular-nums text-muted-foreground">
					<span className="font-semibold text-foreground">{valueText}</span> {ofLabel} {maxText}
				</span>
			</div>
			<div
				role="meter"
				aria-labelledby={labelId}
				aria-valuemin={0}
				aria-valuemax={max}
				aria-valuenow={Math.min(Math.max(0, value), max)}
				aria-valuetext={`${valueText} ${ofLabel} ${maxText}${stateLabel ? `, ${stateLabel}` : ""}`}
				className="h-2 w-full overflow-hidden rounded-full border border-foreground/[0.08] bg-secondary"
			>
				<div
					className={cn(
						"h-full rounded-full transition-all duration-[var(--duration-normal,200ms)] ease-out",
						FILL[state],
					)}
					style={{ width: `${Math.min(share, 1) * 100}%` }}
				/>
			</div>
			{note || stateLabel ? (
				<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
					{note ? <span>{note}</span> : null}
					{stateLabel ? (
						<span
							className={cn(
								"font-medium",
								state === "limit" ? "text-destructive" : "text-foreground",
							)}
						>
							{stateLabel}
						</span>
					) : null}
				</div>
			) : null}
		</div>
	);
}
UsageMeter.displayName = "UsageMeter";

export { UsageMeter };
