import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const statusVariants = cva("inline-flex items-center font-medium text-foreground", {
	variants: {
		size: {
			sm: "gap-1.5 text-xs",
			md: "gap-2 text-sm",
		},
	},
	defaultVariants: { size: "md" },
});

// Each state also has its own shape, so the dots differ without color.
const statusDotVariants = cva("inline-flex shrink-0 items-center justify-center rounded-full", {
	variants: {
		status: {
			online: "bg-[hsl(var(--chart-2,var(--primary)))] forced-colors:bg-[CanvasText]",
			away: "border-2 border-[hsl(var(--chart-4,var(--primary)))] bg-[linear-gradient(to_right,hsl(var(--chart-4,var(--primary)))_50%,transparent_50%)]",
			busy: "bg-destructive before:h-0.5 before:w-1/2 before:rounded-full before:bg-destructive-foreground forced-colors:bg-[CanvasText] forced-colors:before:bg-[Canvas]",
			offline: "border-2 border-muted-foreground",
		},
		size: { sm: "size-2", md: "size-2.5" },
	},
	defaultVariants: { size: "md" },
});

/** Availability shown by {@link Status}. */
export type StatusValue = "online" | "away" | "busy" | "offline";

const STATUS_TEXT: Readonly<Record<StatusValue, string>> = {
	online: "Online",
	away: "Away",
	busy: "Busy",
	offline: "Offline",
};

/** Props for {@link Status}. */
export interface StatusProps
	extends React.HTMLAttributes<HTMLSpanElement>,
		VariantProps<typeof statusVariants> {
	/** Forwarded ref onto the root span. Needs React 19. */
	ref?: React.Ref<HTMLSpanElement>;
	/** The state to show. Sets the dot's color and shape. */
	status: StatusValue;
	/** Label beside the dot. Defaults to the English name of the state. */
	children?: React.ReactNode;
}

/**
 * A dot and a label for the state of a person or service. The label is
 * always visible, so the meaning never rests on color.
 * @returns A span with a decorative dot and the label.
 */
export function Status({ status, size, className, children, ref, ...props }: StatusProps) {
	return (
		<span ref={ref} className={cn(statusVariants({ size }), className)} {...props}>
			<span aria-hidden="true" className={statusDotVariants({ status, size })} />
			<span>{children ?? STATUS_TEXT[status]}</span>
		</span>
	);
}
