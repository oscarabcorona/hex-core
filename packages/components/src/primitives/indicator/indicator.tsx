import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const indicatorVariants = cva("pointer-events-none absolute flex", {
	variants: {
		placement: {
			"top-start": "-translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2",
			"top-end": "translate-x-1/2 -translate-y-1/2 rtl:-translate-x-1/2",
			"bottom-start": "-translate-x-1/2 translate-y-1/2 rtl:translate-x-1/2",
			"bottom-end": "translate-x-1/2 translate-y-1/2 rtl:-translate-x-1/2",
		},
		overlap: { square: "", circle: "" },
	},
	compoundVariants: [
		{ placement: "top-start", overlap: "square", className: "start-0 top-0" },
		{ placement: "top-end", overlap: "square", className: "end-0 top-0" },
		{ placement: "bottom-start", overlap: "square", className: "bottom-0 start-0" },
		{ placement: "bottom-end", overlap: "square", className: "bottom-0 end-0" },
		// 14.6% is where a circle's edge crosses the diagonal of its box.
		{ placement: "top-start", overlap: "circle", className: "start-[14.6%] top-[14.6%]" },
		{ placement: "top-end", overlap: "circle", className: "end-[14.6%] top-[14.6%]" },
		{ placement: "bottom-start", overlap: "circle", className: "bottom-[14.6%] start-[14.6%]" },
		{ placement: "bottom-end", overlap: "circle", className: "bottom-[14.6%] end-[14.6%]" },
	],
	defaultVariants: { placement: "top-end", overlap: "square" },
});

const indicatorMarkVariants = cva(
	"relative flex items-center justify-center rounded-full ring-2 ring-background",
	{
		variants: {
			tone: {
				primary: "bg-primary text-primary-foreground",
				destructive: "bg-destructive text-destructive-foreground",
				neutral: "bg-muted-foreground text-background",
			},
			counted: {
				true: "h-5 min-w-5 px-1 text-[0.6875rem] font-semibold leading-none tabular-nums",
				false: "size-2.5 forced-colors:bg-[CanvasText]",
			},
		},
		defaultVariants: { tone: "destructive", counted: false },
	},
);

/** Props for {@link Indicator}. */
export interface IndicatorProps extends React.HTMLAttributes<HTMLSpanElement> {
	/** Forwarded ref onto the wrapper. Needs React 19. */
	ref?: React.Ref<HTMLSpanElement>;
	/** The element the mark is pinned to. */
	children: React.ReactNode;
	/** What the mark means, read by screen readers: "3 unread messages". */
	label: string;
	/** Number to show. Without it the mark is a dot. Zero hides the mark. */
	count?: number;
	/** Highest number shown before it becomes `max+`. Defaults to 99. */
	max?: number;
	/** Show the mark when `count` is zero. */
	showZero?: boolean;
	/** Corner to pin to. Start and end follow the text direction. */
	placement?: NonNullable<VariantProps<typeof indicatorVariants>["placement"]>;
	/** Shape of the child, so the mark sits on its edge. */
	overlap?: NonNullable<VariantProps<typeof indicatorVariants>["overlap"]>;
	/** Color of the mark. Defaults to `destructive`. */
	tone?: NonNullable<VariantProps<typeof indicatorMarkVariants>["tone"]>;
	/** Pulse to show ongoing activity. Off when the user prefers reduced motion. */
	processing?: boolean;
}

/**
 * Pins a dot or count to a corner of its child.
 * @returns The child in a wrapper, with the mark and its text alternative.
 */
export function Indicator({
	children,
	label,
	count,
	max = 99,
	showZero = false,
	placement,
	overlap,
	tone,
	processing = false,
	className,
	ref,
	...props
}: IndicatorProps) {
	const visible = count !== 0 || showZero;
	const counted = count !== undefined;
	return (
		<span ref={ref} className={cn("relative inline-flex w-fit shrink-0", className)} {...props}>
			{children}
			{visible ? (
				<>
					<span aria-hidden="true" className={indicatorVariants({ placement, overlap })}>
						{processing ? (
							<span
								data-processing=""
								className={cn(
									indicatorMarkVariants({ tone }),
									"absolute inset-0 size-full animate-ping opacity-75 ring-0 motion-reduce:hidden",
								)}
							/>
						) : null}
						<span className={indicatorMarkVariants({ tone, counted })}>
							{counted ? (count > max ? `${max}+` : count) : null}
						</span>
					</span>
					<span className="sr-only">{label}</span>
				</>
			) : null}
		</span>
	);
}
