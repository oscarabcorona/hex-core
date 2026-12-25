"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import * as React from "react";
import { useResetAwareState } from "../../_shared/use-reset-aware-state.js";
import { cn } from "../../lib/utils.js";

// Local ambient — components run in browsers where bundlers (Next, Vite, tsup)
// replace `process.env.NODE_ENV` at build time. Avoids pulling @types/node into
// the components package just for one dev-mode warning.
declare const process: { env?: { NODE_ENV?: string } } | undefined;

interface SliderProps
	extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
	/**
	 * Per-thumb accessible labels. When the slider has multiple thumbs, pass
	 * one entry per thumb (e.g. ["Minimum", "Maximum"]). For a single-thumb
	 * slider, the Root's `aria-label` / `aria-labelledby` is mirrored onto
	 * the thumb automatically — pass `thumbLabels` only when those defaults
	 * are insufficient.
	 */
	thumbLabels?: string[];
}

/**
 * A range input with one or more draggable thumbs.
 * Built on Radix UI Slider with keyboard controls (arrows, Home, End, PageUp/Down).
 */
const Slider = React.forwardRef<
	React.ComponentRef<typeof SliderPrimitive.Root>,
	SliderProps
>(({ className, thumbLabels, value, defaultValue, onValueChange, ...props }, ref) => {
	const [values, setValues] = useResetAwareState(value, defaultValue ?? [props.min ?? 0], onValueChange);
	const vertical = props.orientation === "vertical";
	const rootLabel = props["aria-label"];
	const rootLabelledBy = props["aria-labelledby"];

	if (
		typeof process !== "undefined" &&
		process.env?.NODE_ENV !== "production" &&
		thumbLabels &&
		thumbLabels.length !== values.length
	) {
		console.warn(
			`Slider: thumbLabels.length (${thumbLabels.length}) does not match value.length (${values.length}). ` +
				`Missing labels fall back to indexed names; extra labels are ignored.`,
		);
	}

	// The thumbs carry the name. The root may only have one as a group, or in a role of your own that takes one.
	const named = props.role ? !/^(?:none|presentation|generic)$/.test(props.role) : values.length > 1;

	return (
		<SliderPrimitive.Root
			ref={ref}
			className={cn(
				"relative flex touch-none select-none items-center",
				"data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
				vertical ? "h-40 w-5 flex-col" : "w-full",
				className,
			)}
			{...props}
			role={props.role ?? (values.length > 1 ? "group" : undefined)}
			aria-label={named ? rootLabel : undefined}
			aria-labelledby={named ? rootLabelledBy : undefined}
			value={values}
			onValueChange={setValues}
		>
			<SliderPrimitive.Track
				className={cn(
					"relative grow overflow-hidden rounded-full border border-foreground/[0.08] bg-secondary",
					vertical ? "w-2" : "h-2 w-full",
				)}
			>
				<SliderPrimitive.Range className={cn("absolute bg-primary", vertical ? "w-full" : "h-full")} />
			</SliderPrimitive.Track>
			{values.map((_, i) => {
				const explicit = thumbLabels?.[i];
				const fallback =
					values.length === 1
						? rootLabel
						: rootLabel
							? `${rootLabel} (${i + 1} of ${values.length})`
							: undefined;
				return (
					<SliderPrimitive.Thumb
						// biome-ignore lint/suspicious/noArrayIndexKey: Radix renders one thumb per value by index
						key={i}
						aria-label={explicit ?? fallback}
						aria-labelledby={
							explicit || fallback ? undefined : rootLabelledBy
						}
						className={cn(
							"relative block h-5 w-5 rounded-full border-2 border-primary bg-background after:absolute after:-inset-1",
							"transition-all duration-[var(--duration-normal,200ms)] ease-out shadow-md",
							"hover:shadow-lg hover:scale-110",
							"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							"data-[disabled]:pointer-events-none",
						)}
					/>
				);
			})}
		</SliderPrimitive.Root>
	);
});
Slider.displayName = "Slider";

export type { SliderProps };

export { Slider };
