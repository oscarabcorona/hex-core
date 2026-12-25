"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { moveRadioInRtl } from "../../_shared/move-radio-in-rtl.js";
import { cn } from "../../lib/utils.js";

// React 18 warns about useLayoutEffect in server rendering.
const useIsomorphicLayoutEffect =
	typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

const segmentedControlItemVariants = cva(
	[
		"relative z-10 inline-flex flex-1 cursor-pointer select-none items-center justify-center gap-[var(--gap-sm,0.5rem)] whitespace-nowrap rounded-sm font-medium text-muted-foreground",
		"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
		"hover:text-foreground active:scale-[0.98] motion-reduce:active:scale-100",
		"data-[state=checked]:text-foreground",
		"forced-colors:data-[state=checked]:bg-[Highlight] forced-colors:data-[state=checked]:text-[HighlightText] forced-colors:data-[state=checked]:forced-color-adjust-none",
		"has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
		// High contrast mode removes the ring, which is a shadow. In Tailwind 3
		// `outline-2` sets no style, so the outline is written in full.
		"forced-colors:has-[:focus-visible]:[outline:2px_solid_CanvasText] forced-colors:has-[:focus-visible]:outline-offset-2",
		"has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:disabled]:active:scale-100",
		"[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
	].join(" "),
	{
		variants: {
			size: {
				sm: "min-h-7 px-[var(--space-2,0.5rem)] text-xs",
				md: "min-h-8 px-[var(--space-3,0.75rem)] text-sm",
				lg: "min-h-9 px-[var(--space-4,1rem)] text-base",
			},
		},
		defaultVariants: { size: "md" },
	},
);

type SegmentedControlSize = NonNullable<VariantProps<typeof segmentedControlItemVariants>["size"]>;

interface SegmentedControlContextValue {
	name: string;
	/** False when the group has no public `name`, so the radios stay out of form data. */
	submits: boolean;
	value: string | undefined;
	select: (value: string) => void;
	size: SegmentedControlSize;
	disabled: boolean;
	required: boolean;
	/** True once the sliding indicator is measured and drawn. */
	hasIndicator: boolean;
}

const SegmentedControlContext = React.createContext<SegmentedControlContextValue | null>(null);

/** Position of the sliding indicator, in physical pixels from the left padding edge. */
interface IndicatorBox {
	left: number;
	width: number;
}

/** Props for {@link SegmentedControl}. */
export interface SegmentedControlProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
	/** Forwarded ref onto the root `role="radiogroup"` element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled selected value. */
	value?: string;
	/** Selected value on first render when uncontrolled. */
	defaultValue?: string;
	/** Called with the new value when the user picks another segment. */
	onValueChange?: (value: string) => void;
	/** Form field name. The selected value is submitted under it. */
	name?: string;
	/** Height and text size of every segment. Default `"md"`. */
	size?: SegmentedControlSize;
	/** Disable every segment. */
	disabled?: boolean;
	/** Require a choice before the surrounding form can be submitted. */
	required?: boolean;
	/** Stretch to the container width, with equal segments. */
	fullWidth?: boolean;
}

/**
 * A compact single-choice control: two to five short options side by side,
 * with an indicator that slides to the selected one.
 *
 * Built on native radio inputs, so arrow keys, form submission and `required`
 * come from the browser. In right-to-left text the left and right keys are
 * handled here, because browsers disagree on them.
 * @example
 * ```tsx
 * <SegmentedControl defaultValue="week" aria-label="Range">
 *   <SegmentedControlItem value="day">Day</SegmentedControlItem>
 *   <SegmentedControlItem value="week">Week</SegmentedControlItem>
 * </SegmentedControl>
 * ```
 * @returns A radio group drawn as one segmented bar.
 */
export function SegmentedControl({
	ref,
	value: valueProp,
	defaultValue,
	onValueChange,
	name,
	size = "md",
	disabled = false,
	required = false,
	fullWidth = false,
	className,
	children,
	onKeyDown,
	...props
}: SegmentedControlProps) {
	const generatedName = React.useId();
	const [innerValue, setInnerValue] = React.useState(defaultValue);
	const value = valueProp ?? innerValue;
	const trackRef = React.useRef<HTMLDivElement>(null);
	const [indicator, setIndicator] = React.useState<IndicatorBox | null>(null);

	// Follow the selected segment: on selection, and whenever a segment resizes
	// (font load, container change, translated labels).
	useIsomorphicLayoutEffect(() => {
		const track = trackRef.current;
		if (!track) return;
		const measure = () => {
			const active = track.querySelector('[data-slot="segment"][data-state="checked"]');
			const next =
				active instanceof HTMLElement && active.offsetWidth > 0
					? { left: active.offsetLeft, width: active.offsetWidth }
					: null;
			setIndicator((prev) =>
				prev?.left === next?.left && prev?.width === next?.width ? prev : next,
			);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(track);
		for (const segment of track.querySelectorAll('[data-slot="segment"]')) {
			observer.observe(segment);
		}
		return () => observer.disconnect();
	}, [value, children]);

	// A form reset checks whichever radio the browser holds as the default, so
	// point that at the value to show, and bring React state back with it.
	useFormReset(trackRef, () => {
		const target = valueProp ?? defaultValue;
		for (const radio of trackRef.current?.querySelectorAll("input") ?? []) {
			radio.defaultChecked = radio.value === target;
		}
		setInnerValue(defaultValue);
	});

	const select = React.useCallback(
		(next: string) => {
			if (valueProp === undefined) setInnerValue(next);
			onValueChange?.(next);
		},
		[onValueChange, valueProp],
	);

	const context = React.useMemo(
		() => ({
			name: name ?? generatedName,
			submits: name !== undefined,
			value,
			select,
			size,
			disabled,
			required,
			hasIndicator: indicator !== null,
		}),
		[name, generatedName, value, select, size, disabled, required, indicator],
	);

	return (
		<div
			ref={ref}
			role="radiogroup"
			aria-disabled={disabled || undefined}
			aria-required={required || undefined}
			className={cn(
				"rounded-md border border-foreground/[0.06] bg-muted p-[var(--space-1,0.25rem)] shadow-sm",
				"aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive",
				fullWidth ? "flex w-full" : "inline-flex w-fit",
				className,
			)}
			{...props}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				moveRadioInRtl(event);
			}}
		>
			<div ref={trackRef} className="relative flex w-full items-stretch">
				{indicator ? (
					<span
						aria-hidden="true"
						data-slot="indicator"
						// `left` + translate are physical on purpose: offsetLeft is too.
						className="absolute inset-y-0 left-0 rounded-sm bg-background shadow-sm inset-ring-1 inset-ring-foreground/[0.08] transition-[transform,width] duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none"
						style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
					/>
				) : null}
				<SegmentedControlContext.Provider value={context}>
					{children}
				</SegmentedControlContext.Provider>
			</div>
		</div>
	);
}

/** Props for {@link SegmentedControlItem}. */
export interface SegmentedControlItemProps
	extends Omit<React.LabelHTMLAttributes<HTMLLabelElement>, "htmlFor"> {
	/** Forwarded ref onto the segment's `<label>`. Needs React 19. */
	ref?: React.Ref<HTMLLabelElement>;
	/** Value reported when this segment is selected. */
	value: string;
	/** Disable this segment only. */
	disabled?: boolean;
	/** Accessible name for an icon-only segment. Applied to the radio input. */
	"aria-label"?: string;
}

/**
 * One segment of a {@link SegmentedControl}.
 * @returns A label wrapping a visually hidden radio input.
 */
export function SegmentedControlItem({
	ref,
	value,
	disabled = false,
	className,
	children,
	"aria-label": ariaLabel,
	...props
}: SegmentedControlItemProps) {
	const context = React.useContext(SegmentedControlContext);
	if (!context) {
		throw new Error("SegmentedControlItem must be used inside SegmentedControl");
	}
	const checked = context.value === value;
	return (
		<label
			ref={ref}
			data-slot="segment"
			data-state={checked ? "checked" : "unchecked"}
			className={cn(
				segmentedControlItemVariants({ size: context.size }),
				// Before the first measurement (and in server HTML) the segment draws its own fill.
				checked && !context.hasIndicator && "bg-background shadow-sm",
				className,
			)}
			{...props}
		>
			<input
				type="radio"
				className="sr-only"
				name={context.name}
				// Pointing `form` at no real form keeps an unnamed group out of the form's data.
				form={context.submits ? undefined : context.name}
				value={value}
				checked={checked}
				disabled={context.disabled || disabled}
				required={context.required}
				aria-label={ariaLabel}
				onChange={() => context.select(value)}
			/>
			{children}
		</label>
	);
}
