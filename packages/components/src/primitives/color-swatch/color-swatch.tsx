"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { moveRadioInRtl } from "../../_shared/move-radio-in-rtl.js";
import { cn } from "../../lib/utils.js";

const colorSwatchVariants = cva(
	[
		"relative inline-flex shrink-0 items-center justify-center",
		// The inner ring outlines colors that match the page.
		"shadow-sm inset-ring-1 inset-ring-foreground/30 [forced-color-adjust:none]",
	].join(" "),
	{
		variants: {
			size: { sm: "size-6", md: "size-8", lg: "size-10" },
			shape: { circle: "rounded-full", square: "rounded-md" },
		},
		defaultVariants: { size: "md", shape: "circle" },
	},
);

type ColorSwatchStyle = VariantProps<typeof colorSwatchVariants>;

/** Props for the ColorSwatch component. */
export interface ColorSwatchProps {
	/** Any CSS color, such as `hsl(var(--chart-1))` or a value from your data. */
	color: string;
	/** Name of the color, read by screen readers and shown on hover. */
	label: string;
	/** Swatch size: 24, 32 or 40 pixels. */
	size?: "sm" | "md" | "lg";
	/** Swatch outline. */
	shape?: "circle" | "square";
	/** Extra class names. */
	className?: string;
	/** Ref to the swatch. Needs React 19. */
	ref?: React.Ref<HTMLSpanElement>;
}

/** Props for the ColorSwatchGroup component. */
export interface ColorSwatchGroupProps {
	/** ColorSwatchItem elements. */
	children: React.ReactNode;
	/** Controlled value of the selected item. */
	value?: string;
	/** Value selected at first when uncontrolled. */
	defaultValue?: string;
	/** Called with the value of the item the user selects. */
	onValueChange?: (value: string) => void;
	/** Form field name. Without it the group stays out of the form data. */
	name?: string;
	/** Disable every item. */
	disabled?: boolean;
	/** Block form submission until an item is selected. Needs `name`. */
	required?: boolean;
	/** Size of every swatch in the group. */
	size?: "sm" | "md" | "lg";
	/** Outline of every swatch in the group. */
	shape?: "circle" | "square";
	/** Extra class names on the group. */
	className?: string;
	/** Ref to the group. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Name of the group. */
	"aria-label"?: string;
	/** Id of a visible label that names the group. */
	"aria-labelledby"?: string;
	/** Id of hint or error text. */
	"aria-describedby"?: string;
	/** Mark the group invalid. */
	"aria-invalid"?: boolean;
}

/** Props for the ColorSwatchItem component. */
export interface ColorSwatchItemProps {
	/** Value reported and submitted when selected. */
	value: string;
	/** Any CSS color. */
	color: string;
	/** Name of the color, read by screen readers and shown on hover. */
	label: string;
	/** Disable this item. */
	disabled?: boolean;
	/** Extra class names on the swatch. */
	className?: string;
	/** Ref to the radio input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
}

interface ColorSwatchGroupState extends ColorSwatchStyle {
	name: string;
	/** False when the group has no public `name`, so the radios stay out of form data. */
	submits: boolean;
	value?: string;
	defaultValue?: string;
	disabled?: boolean;
	required?: boolean;
	onSelect: (value: string) => void;
}

const ColorSwatchContext = React.createContext<ColorSwatchGroupState | null>(null);

/**
 * A single named color sample.
 * @returns An image-role element painted with the color.
 * @example
 * ```tsx
 * <ColorSwatch color="hsl(var(--chart-2))" label="Teal" />
 * ```
 */
function ColorSwatch({ color, label, size, shape, className, ref }: ColorSwatchProps) {
	return (
		<span
			ref={ref}
			role="img"
			aria-label={label}
			title={label}
			style={{ backgroundColor: color }}
			className={cn(colorSwatchVariants({ size, shape }), className)}
		/>
	);
}

/**
 * Pick one color from a fixed set. Built on native radio inputs, so arrow keys,
 * form submission and `required` come from the browser.
 * @returns A radio group of color swatches.
 * @example
 * ```tsx
 * <ColorSwatchGroup aria-label="Label color" name="color" defaultValue="teal">
 *   <ColorSwatchItem value="coral" color="hsl(var(--chart-1))" label="Coral" />
 *   <ColorSwatchItem value="teal" color="hsl(var(--chart-2))" label="Teal" />
 * </ColorSwatchGroup>
 * ```
 */
function ColorSwatchGroup({
	children,
	value,
	defaultValue,
	onValueChange,
	name,
	disabled,
	required,
	size,
	shape,
	className,
	ref,
	...ariaProps
}: ColorSwatchGroupProps) {
	const fallbackName = React.useId();
	const rootRef = React.useRef<HTMLDivElement>(null);
	React.useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
		ref,
		() => rootRef.current,
		[],
	);
	// The browser checks the radio that was the default at first. A controlled
	// group must keep showing its value instead.
	useFormReset(rootRef, () => {
		if (value === undefined) return;
		for (const radio of rootRef.current?.querySelectorAll("input") ?? []) {
			radio.defaultChecked = radio.value === value;
		}
	});
	return (
		<ColorSwatchContext.Provider
			value={{
				name: name ?? fallbackName,
				submits: name !== undefined,
				value,
				defaultValue,
				disabled,
				required,
				size,
				shape,
				onSelect: (next) => onValueChange?.(next),
			}}
		>
			<div
				ref={rootRef}
				role="radiogroup"
				aria-required={required || undefined}
				aria-disabled={disabled || undefined}
				className={cn("flex flex-wrap gap-[var(--gap-sm,0.5rem)]", className)}
				onKeyDown={moveRadioInRtl}
				{...ariaProps}
			>
				{children}
			</div>
		</ColorSwatchContext.Provider>
	);
}

/**
 * One selectable color. Must be inside a ColorSwatchGroup.
 * @returns A radio input drawn as a color swatch.
 */
function ColorSwatchItem({ value, color, label, disabled, className, ref }: ColorSwatchItemProps) {
	const group = React.useContext(ColorSwatchContext);
	if (!group) throw new Error("ColorSwatchItem must be used inside a ColorSwatchGroup.");
	const isDisabled = disabled || group.disabled;
	const checked =
		group.value === undefined
			? { defaultChecked: group.defaultValue === value }
			: { checked: group.value === value };

	return (
		<label
			title={label}
			className={cn(
				"relative inline-flex cursor-pointer transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"active:scale-[0.98]",
				isDisabled && "pointer-events-none opacity-50",
			)}
		>
			<input
				ref={ref}
				type="radio"
				name={group.name}
				// Pointing `form` at no real form keeps an unnamed group out of the form's data.
				form={group.submits ? undefined : group.name}
				value={value}
				aria-label={label}
				disabled={isDisabled}
				required={group.required}
				onChange={() => group.onSelect(value)}
				className="peer absolute inset-0 size-full cursor-pointer opacity-0"
				{...checked}
			/>
			<span
				aria-hidden="true"
				style={{ backgroundColor: color }}
				className={cn(
					colorSwatchVariants({ size: group.size, shape: group.shape }),
					"pointer-events-none transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
					"peer-hover:shadow-md peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
					"[&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100",
					className,
				)}
			>
				{/* A light check with a dark outline, or the reverse in dark mode: one of the
				    two always contrasts with the swatch. */}
				<svg
					viewBox="0 0 24 24"
					fill="none"
					strokeLinecap="round"
					strokeLinejoin="round"
					className="size-2/3"
				>
					<path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth="7" className="stroke-foreground" />
					<path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth="3" className="stroke-background" />
				</svg>
			</span>
		</label>
	);
}

export { ColorSwatch, ColorSwatchGroup, ColorSwatchItem };
