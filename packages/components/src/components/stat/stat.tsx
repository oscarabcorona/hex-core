import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const statVariants = cva(
	"m-0 flex min-w-0 flex-wrap items-baseline gap-x-[var(--space-2,0.5rem)] gap-y-[var(--space-1,0.25rem)]",
	{
		variants: {
			variant: {
				default: "",
				card: "rounded-lg border border-foreground/[0.08] bg-card p-[var(--space-4,1rem)] text-card-foreground shadow-sm",
			},
		},
		defaultVariants: { variant: "default" },
	},
);

const statTrendVariants = cva("m-0 inline-flex items-center gap-1 text-sm font-medium", {
	variants: {
		sentiment: {
			positive: "text-primary",
			negative: "text-destructive",
			neutral: "text-muted-foreground",
		},
	},
});

/** Which way a figure moved. */
export type StatTrendDirection = "up" | "down" | "flat";

/** Whether a movement is good news. */
export type StatTrendSentiment = NonNullable<VariantProps<typeof statTrendVariants>["sentiment"]>;

/** Everything that follows from a direction. */
const TREND: Readonly<
	Record<StatTrendDirection, { text: string; path: string; sentiment: StatTrendSentiment }>
> = {
	up: { text: "Up", path: "M8 13V3M3.5 7.5 8 3l4.5 4.5", sentiment: "positive" },
	down: { text: "Down", path: "M8 3v10M3.5 8.5 8 13l4.5-4.5", sentiment: "negative" },
	flat: { text: "No change", path: "M3 8h10", sentiment: "neutral" },
};

/** Props for {@link Stat}. */
export interface StatProps
	extends React.HTMLAttributes<HTMLDListElement>,
		VariantProps<typeof statVariants> {
	/** Forwarded ref onto the `dl`. Needs React 19. */
	ref?: React.Ref<HTMLDListElement>;
}

/**
 * One key figure: a label, its value, and optionally a trend and help text.
 * @returns A `dl`, so the value is tied to its label.
 */
export function Stat({ variant, className, ref, ...props }: StatProps) {
	return <dl ref={ref} className={cn(statVariants({ variant }), className)} {...props} />;
}

/** Props for {@link StatLabel}, {@link StatValue} and {@link StatHelp}. */
export interface StatPartProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the part's element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
}

/**
 * What the figure measures. Put it first.
 * @returns A `dt` on its own line.
 */
export function StatLabel({ className, ref, ...props }: StatPartProps) {
	return (
		<dt
			ref={ref}
			className={cn("basis-full text-sm font-medium text-muted-foreground", className)}
			{...props}
		/>
	);
}

/**
 * The figure itself.
 * @returns A `dd` with digits of equal width.
 */
export function StatValue({ className, ref, ...props }: StatPartProps) {
	return (
		<dd
			ref={ref}
			className={cn("m-0 text-3xl font-semibold leading-9 tracking-tight tabular-nums", className)}
			{...props}
		/>
	);
}

/** Props for {@link StatTrend}. */
export interface StatTrendProps extends StatPartProps {
	/** Which way the figure moved. Sets the arrow and the spoken word. */
	direction: StatTrendDirection;
	/** Whether the movement is good. Defaults to good for up and bad for down; set it when lower is better. */
	sentiment?: StatTrendSentiment;
	/** Word for the direction, for other languages. Defaults to "Up", "Down" or "No change". */
	directionLabel?: string;
	/** Size of the change, such as "12%". Without it the direction word is shown. */
	children?: React.ReactNode;
}

/**
 * How the figure changed. The direction is an arrow and a word as well as a color.
 * @returns A `dd` read as "Up 12%".
 */
export function StatTrend({
	direction,
	sentiment,
	directionLabel,
	className,
	children,
	ref,
	...props
}: StatTrendProps) {
	const trend = TREND[direction];
	const word = directionLabel ?? trend.text;
	return (
		<dd
			ref={ref}
			className={cn(statTrendVariants({ sentiment: sentiment ?? trend.sentiment }), className)}
			{...props}
		>
			<svg
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				className="size-3.5 shrink-0"
			>
				<path d={trend.path} />
			</svg>
			{children === undefined ? (
				word
			) : (
				<>
					<span className="sr-only">{`${word} `}</span>
					{children}
				</>
			)}
		</dd>
	);
}

/**
 * Context for the figure, such as the period it covers.
 * @returns A `dd` on its own line.
 */
export function StatHelp({ className, ref, ...props }: StatPartProps) {
	return (
		<dd
			ref={ref}
			className={cn("m-0 basis-full text-sm leading-5 text-muted-foreground", className)}
			{...props}
		/>
	);
}

/** Props for {@link StatGroup}. */
export interface StatGroupProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the group. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Lays out several {@link Stat} blocks in equal columns that wrap when narrow.
 * Name it with `aria-label` when no heading introduces it.
 * @returns An element with the `group` role.
 */
export function StatGroup({ className, ref, ...props }: StatGroupProps) {
	return (
		<div
			ref={ref}
			role="group"
			className={cn(
				"grid w-full grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-[var(--space-4,1rem)]",
				className,
			)}
			{...props}
		/>
	);
}
