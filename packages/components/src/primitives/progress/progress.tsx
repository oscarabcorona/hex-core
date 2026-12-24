"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";
import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * A horizontal progress bar from 0–100%.
 * Built on Radix UI Progress for aria-valuenow/max wiring.
 */
const Progress = React.forwardRef<
	React.ComponentRef<typeof ProgressPrimitive.Root>,
	React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, max = 100, ...props }, ref) => {
	// Radix reads an invalid value as "unknown amount", so both are made valid first.
	const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
	const amount = Number.isFinite(value) ? Math.min(safeMax, Math.max(0, value ?? 0)) : 0;
	return (
		<ProgressPrimitive.Root
			ref={ref}
			// A missing value counts as 0, so ARIA (aria-valuenow) matches the fill.
			// Consumers who want an indeterminate loading bar should use <Skeleton />.
			value={amount}
			max={safeMax}
			className={cn(
				"relative h-2 w-full overflow-hidden rounded-full border border-foreground/[0.08] bg-secondary",
				className,
			)}
			{...props}
		>
			<ProgressPrimitive.Indicator
				// `scale` itself, as Tailwind 3 mirrors with the transform set inline below.
				className="h-full w-full flex-1 bg-primary transition-transform duration-500 ease-out rtl:[scale:-1_1] forced-colors:bg-[Highlight] motion-reduce:transition-none"
				style={{ transform: `translateX(-${100 - (amount / safeMax) * 100}%)` }}
			/>
		</ProgressPrimitive.Root>
	);
});
Progress.displayName = "Progress";

export { Progress };
