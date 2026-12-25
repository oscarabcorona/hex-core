import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const progressCircleVariants = cva(
	"relative inline-flex shrink-0 items-center justify-center text-foreground",
	{
		variants: {
			size: {
				sm: "w-10 text-xs",
				md: "w-16 text-sm",
				lg: "w-24 text-lg",
				xl: "w-36 text-2xl",
			},
			shape: {
				circle: "aspect-square",
				semicircle: "aspect-[2/1] items-end",
			},
		},
		defaultVariants: { size: "md", shape: "circle" },
	},
);

/** Props for {@link ProgressCircle}. */
export interface ProgressCircleProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "role">,
		VariantProps<typeof progressCircleVariants> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Amount completed, from 0 to `max`. Leave out or pass `null` when the amount is unknown. */
	value?: number | null;
	/** Value that means complete. */
	max?: number;
	/** Ring thickness, in hundredths of the diameter. Clamped between 2 and 30. */
	thickness?: number;
	/** Accessible name. Use `aria-labelledby` instead when a visible label exists. */
	label?: string;
	/** Spoken form of the value, such as "3 of 8 files". Defaults to the percentage. */
	valueText?: string;
	/** Center label. Screen readers get `valueText`, not this content. */
	children?: React.ReactNode;
}

/**
 * Circular or semi-circular progress indicator, determinate or indeterminate.
 * Has no hooks or handlers, so it renders on the server.
 * @example
 * ```tsx
 * <ProgressCircle value={72} label="Storage migration">72%</ProgressCircle>
 * ```
 * @returns An element with the progressbar role wrapping an SVG ring.
 */
function ProgressCircle({
	value,
	max = 100,
	thickness = 10,
	size,
	shape = "circle",
	label = "Progress",
	valueText,
	children,
	className,
	ref,
	...props
}: ProgressCircleProps) {
	const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
	const known = typeof value === "number" && Number.isFinite(value);
	const amount = known ? Math.min(safeMax, Math.max(0, value)) : 0;
	const percent = (amount / safeMax) * 100;
	const stroke = Math.min(30, Math.max(2, thickness));
	const radius = 50 - stroke / 2;
	const semicircle = shape === "semicircle";
	// Both paths start where reading starts: the top of a ring, the left of a gauge.
	const path = semicircle
		? `M ${50 - radius} 50 A ${radius} ${radius} 0 0 1 ${50 + radius} 50`
		: `M 50 ${50 - radius} A ${radius} ${radius} 0 1 1 50 ${50 + radius} A ${radius} ${radius} 0 1 1 50 ${50 - radius}`;
	// A round cap would paint a dot at 0%, and spill past the ends of a gauge.
	const linecap = semicircle ? "butt" : "round";

	return (
		<div
			ref={ref}
			role="progressbar"
			aria-label={props["aria-labelledby"] ? undefined : label}
			aria-valuemin={0}
			aria-valuemax={safeMax}
			aria-valuenow={known ? amount : undefined}
			aria-valuetext={known ? (valueText ?? `${Math.round(percent)}%`) : valueText}
			data-state={known ? (amount === safeMax ? "complete" : "loading") : "indeterminate"}
			className={cn(progressCircleVariants({ size, shape }), className)}
			{...props}
		>
			<svg
				viewBox={semicircle ? "0 0 100 50" : "0 0 100 100"}
				fill="none"
				strokeWidth={stroke}
				aria-hidden="true"
				className={cn(
					"absolute inset-0 size-full",
					semicircle && "rtl:-scale-x-100",
					!known && "motion-reduce:animate-none",
					!known && (semicircle ? "animate-pulse" : "animate-spin"),
				)}
			>
				<path d={path} className="stroke-foreground/15" />
				{known && percent === 0 ? null : (
					<path
						d={path}
						pathLength={100}
						strokeLinecap={linecap}
						strokeDasharray={known ? `${percent} 100` : semicircle ? "100 100" : "25 100"}
						className="stroke-primary transition-all duration-500 ease-out motion-reduce:transition-none"
					/>
				)}
			</svg>
			{children === undefined || children === null ? null : (
				<span className="relative font-semibold leading-none tabular-nums">{children}</span>
			)}
		</div>
	);
}

export { ProgressCircle };
