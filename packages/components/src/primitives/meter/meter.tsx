"use client";

import { Meter as MeterPrimitive } from "@base-ui/react/meter";
import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";

/** How good the current value is, given the low, high and optimum bounds. */
export type MeterZone = "optimal" | "fair" | "poor";

/** Bounds that decide which zone a value falls in. */
export interface MeterBounds {
	/** Lowest possible value. */
	min: number;
	/** Highest possible value. */
	max: number;
	/** Upper edge of the low range. */
	low?: number;
	/** Lower edge of the high range. */
	high?: number;
	/** The best value. Its range decides which direction is good. */
	optimum?: number;
}

/** Props for {@link Meter}. */
export interface MeterProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "role"> {
	/** Forwarded ref onto the meter element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Current measurement. Values outside the range are clamped. */
	value: number;
	/** Lowest possible value. */
	min?: number;
	/** Highest possible value. */
	max?: number;
	/** Upper edge of the low range. */
	low?: number;
	/** Lower edge of the high range. */
	high?: number;
	/** The best value; the range it falls in is the optimal zone. Defaults to the midpoint. */
	optimum?: number;
	/** Visible label, which also names the meter. Without it, pass `aria-label`. */
	label?: React.ReactNode;
	/** Shows the formatted value above the track. */
	showValue?: boolean;
	/** Number format for the value. Defaults to the share of the range as a percentage. */
	format?: Intl.NumberFormatOptions;
	/** Locale for the value. Set it when server rendering, so both renders agree. */
	locale?: Intl.LocalesArgument;
	/** Text for each zone, shown and announced. Used only when `low` or `high` is set. */
	zoneLabels?: Partial<Record<MeterZone, string>>;
}

const DEFAULT_ZONE_LABELS: Record<MeterZone, string> = {
	optimal: "Good",
	fair: "Fair",
	poor: "Poor",
};

const ZONE_FILL: Record<MeterZone, string> = {
	optimal: "hsl(var(--primary))",
	fair: pickChartHue(3),
	poor: "hsl(var(--destructive))",
};

/**
 * Classify a value the way the HTML meter element does: the range holding
 * `optimum` is optimal, the one next to it is fair, and the far one is poor.
 * @param value - The measurement
 * @param bounds - The range and its thresholds
 * @returns The zone, or null when neither threshold is set
 */
export function getMeterZone(value: number, bounds: MeterBounds): MeterZone | null {
	const { min, max } = bounds;
	if (bounds.low === undefined && bounds.high === undefined) return null;
	const low = Math.min(max, Math.max(min, bounds.low ?? min));
	const high = Math.min(max, Math.max(low, bounds.high ?? max));
	const optimum = Math.min(max, Math.max(min, bounds.optimum ?? (min + max) / 2));

	if (optimum < low) return value <= low ? "optimal" : value <= high ? "fair" : "poor";
	if (optimum > high) return value >= high ? "optimal" : value >= low ? "fair" : "poor";
	return value >= low && value <= high ? "optimal" : "fair";
}

/**
 * Shows a measurement inside a known range, such as disk use or password
 * strength, with optional zones that say in words whether the value is good.
 * @example
 * ```tsx
 * <Meter label="Disk usage" value={92} low={60} high={85} optimum={0} />
 * ```
 * @returns An element with the meter role, its label, value, zone and track.
 */
function Meter({
	value,
	min = 0,
	max = 100,
	low,
	high,
	optimum,
	label,
	showValue = true,
	format,
	locale,
	zoneLabels,
	className,
	ref,
	...props
}: MeterProps) {
	const labelId = React.useId();
	const zone = getMeterZone(value, { min, max, low, high, optimum });
	const zoneText = zone ? (zoneLabels?.[zone] ?? DEFAULT_ZONE_LABELS[zone]) : null;
	const thresholds = [low, high].filter(
		(edge): edge is number => edge !== undefined && edge > min && edge < max,
	);

	return (
		<MeterPrimitive.Root
			ref={ref}
			value={value}
			min={min}
			max={max}
			format={format}
			locale={locale}
			getAriaValueText={(formatted) => (zoneText ? `${formatted}, ${zoneText}` : formatted)}
			data-zone={zone ?? undefined}
			// The primitive adds the name only once scripts run, so give it here too.
			aria-labelledby={label && !props["aria-label"] ? labelId : undefined}
			className={cn("flex w-full flex-col gap-[var(--space-2,0.5rem)] text-sm", className)}
			{...props}
		>
			{label || showValue || zoneText ? (
				<div className="flex items-baseline gap-[var(--gap-sm,0.5rem)]">
					{label ? (
						<MeterPrimitive.Label id={labelId} className="min-w-0 font-medium text-foreground">
							{label}
						</MeterPrimitive.Label>
					) : null}
					<span
						aria-hidden="true"
						className="ms-auto flex shrink-0 items-baseline gap-[var(--gap-sm,0.5rem)]"
					>
						{zoneText ? <span className="font-medium text-foreground">{zoneText}</span> : null}
						{showValue ? (
							<MeterPrimitive.Value className="tabular-nums text-muted-foreground" />
						) : null}
					</span>
				</div>
			) : null}
			<MeterPrimitive.Track className="relative h-2 w-full overflow-hidden rounded-full bg-foreground/15 forced-colors:border">
				<MeterPrimitive.Indicator
					// High contrast mode drops the color; important, as the color is
					// inline, with the mark in front because Tailwind 3 reads it only there.
					className="rounded-full transition-all duration-500 ease-out motion-reduce:transition-none forced-colors:!bg-[Highlight]"
					style={{ backgroundColor: zone ? ZONE_FILL[zone] : ZONE_FILL.optimal }}
				/>
				{thresholds.map((edge) => (
					<span
						key={edge}
						aria-hidden="true"
						className="absolute inset-y-0 w-0.5 bg-background"
						style={{ insetInlineStart: `${((edge - min) / (max - min)) * 100}%` }}
					/>
				))}
			</MeterPrimitive.Track>
		</MeterPrimitive.Root>
	);
}

export { Meter };
