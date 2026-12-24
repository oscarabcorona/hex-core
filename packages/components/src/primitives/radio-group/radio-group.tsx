"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import * as React from "react";
import { useResetAwareState } from "../../_shared/use-reset-aware-state.js";
import { cn } from "../../lib/utils.js";

/** Root container for a radio group. Pair with one or more RadioGroupItem. */
const RadioGroup = React.forwardRef<
	React.ComponentRef<typeof RadioGroupPrimitive.Root>,
	React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, value: valueProp, defaultValue, onValueChange, ...props }, ref) => {
	const [value, setValue] = useResetAwareState<string | null>(
		valueProp,
		defaultValue ?? null,
		// A form reset reports null when nothing was selected at first.
		(next) => onValueChange?.(next ?? ""),
	);
	return (
	<RadioGroupPrimitive.Root
		className={cn(
			"grid gap-[var(--gap-sm,0.5rem)] data-[orientation=horizontal]:flex data-[orientation=horizontal]:flex-row",
			className,
		)}
		ref={ref}
		{...props}
		value={value}
		onValueChange={setValue}
	/>
	);
});
RadioGroup.displayName = "RadioGroup";

/** A single radio option within a RadioGroup. */
const RadioGroupItem = React.forwardRef<
	React.ComponentRef<typeof RadioGroupPrimitive.Item>,
	React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>
>(({ className, ...props }, ref) => (
	<RadioGroupPrimitive.Item
		ref={ref}
		className={cn(
			"relative aspect-square h-4 w-4 rounded-full border border-input after:absolute after:-inset-[5px]",
			"transition-all duration-[var(--duration-normal,200ms)] ease-out shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
			"hover:border-ring/50 hover:shadow-md",
			"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
			"disabled:cursor-not-allowed disabled:opacity-50",
			"data-[state=checked]:border-primary",
			className,
		)}
		{...props}
	>
		<RadioGroupPrimitive.Indicator className="flex items-center justify-center">
			<svg
				viewBox="0 0 24 24"
				fill="currentColor"
				// Browsers leave SVG colors alone in high contrast mode, so set one that shows.
				className="h-2 w-2 text-primary forced-colors:text-[CanvasText]"
				aria-hidden="true"
			>
				<circle cx="12" cy="12" r="10" />
			</svg>
		</RadioGroupPrimitive.Indicator>
	</RadioGroupPrimitive.Item>
));
RadioGroupItem.displayName = "RadioGroupItem";

export { RadioGroup, RadioGroupItem };
