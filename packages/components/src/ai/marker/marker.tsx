import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

/** What a marker reports. Drives its icon and color. */
export type MarkerTone = "neutral" | "info" | "success" | "warning" | "error";

const markerVariants = cva("flex w-full items-center gap-[var(--space-3,0.75rem)] text-xs", {
	variants: {
		variant: {
			line: [
				"py-[var(--space-2,0.5rem)] text-center",
				"before:h-px before:min-w-4 before:flex-1 before:bg-border before:content-['']",
				"after:h-px after:min-w-4 after:flex-1 after:bg-border after:content-['']",
			].join(" "),
			note: "rounded-md border px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-start",
		},
		tone: {
			neutral: "text-muted-foreground",
			info: "text-foreground",
			success: "text-foreground",
			warning: "text-foreground",
			error: "text-destructive",
		},
	},
	compoundVariants: [
		{ variant: "note", tone: "neutral", className: "border-border bg-muted/40" },
		{ variant: "note", tone: "info", className: "border-[hsl(var(--chart-3,var(--primary))/0.5)] bg-[hsl(var(--chart-3,var(--primary))/0.08)]" },
		{ variant: "note", tone: "success", className: "border-[hsl(var(--chart-2,var(--primary))/0.5)] bg-[hsl(var(--chart-2,var(--primary))/0.08)]" },
		{ variant: "note", tone: "warning", className: "border-[hsl(var(--chart-4,var(--primary))/0.6)] bg-[hsl(var(--chart-4,var(--primary))/0.1)]" },
		{ variant: "note", tone: "error", className: "border-destructive/50 bg-destructive/5" },
	],
	defaultVariants: { variant: "line", tone: "neutral" },
});

/** Word that says each tone to screen readers, before the text. */
export type MarkerLabels = Record<Exclude<MarkerTone, "neutral">, string>;

/** Props of {@link Marker}. */
export interface MarkerProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** `line` draws a rule on both sides of the text, `note` draws a box. Defaults to `line`. */
	variant?: "line" | "note";
	/** What the marker reports. Defaults to `neutral`, which has no icon. */
	tone?: MarkerTone;
	/** Replaces the icon of the tone. Pass `null` for no icon. */
	icon?: React.ReactNode;
	/** Machine-readable date or time (ISO 8601). Wraps the text in a `<time>` element. */
	dateTime?: string;
	/** Replacement words for the tones, for translation. */
	labels?: Partial<MarkerLabels>;
	/** The text of the marker, e.g. "Today" or "Context compacted". */
	children: React.ReactNode;
}

const TONE: Record<Exclude<MarkerTone, "neutral">, { icon: string; path: string }> = {
	info: { icon: "text-[hsl(var(--chart-3,var(--primary)))]", path: "M8 7.5V11M8 5h.01" },
	success: { icon: "text-[hsl(var(--chart-2,var(--primary)))]", path: "M5.5 8.25L7.25 10 10.5 6" },
	warning: { icon: "text-[hsl(var(--chart-4,var(--primary)))]", path: "M8 5v3.5M8 11h.01" },
	error: { icon: "text-destructive", path: "M6 6l4 4M10 6l-4 4" },
};

const DEFAULT_LABELS: MarkerLabels = { info: "Info", success: "Success", warning: "Warning", error: "Error" };

/**
 * A divider or a short note between the messages of a conversation: a date,
 * "Context compacted", "Model changed", or an error that belongs to no
 * message. Renders on the server.
 * @example
 * <Marker dateTime="2026-03-14">Saturday, March 14</Marker>
 * @example
 * <Marker variant="note" tone="error">The connection was lost. Your last message was not sent.</Marker>
 * @returns A row with the text, and an icon for every tone but `neutral`.
 */
function Marker({
	variant = "line",
	tone = "neutral",
	icon,
	dateTime,
	labels,
	children,
	className,
	ref,
	...props
}: MarkerProps) {
	const style = tone === "neutral" ? null : TONE[tone];
	const spokenTone = tone === "neutral" ? null : (labels?.[tone] ?? DEFAULT_LABELS[tone]);
	const shownIcon =
		icon === undefined && style ? (
			<svg
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.5"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={style.icon}
			>
				<circle cx="8" cy="8" r="6" />
				<path d={style.path} />
			</svg>
		) : (
			icon
		);

	return (
		<div ref={ref} data-tone={tone} className={cn(markerVariants({ variant, tone }), className)} {...props}>
			<div className="flex min-w-0 items-center gap-1.5">
				{shownIcon ? (
					<span aria-hidden="true" className="shrink-0 [&_svg]:size-3.5">
						{shownIcon}
					</span>
				) : null}
				<div className="min-w-0 break-words">
					{spokenTone ? <span className="sr-only">{spokenTone}: </span> : null}
					{dateTime === undefined ? children : <time dateTime={dateTime}>{children}</time>}
				</div>
			</div>
		</div>
	);
}

export { Marker };
