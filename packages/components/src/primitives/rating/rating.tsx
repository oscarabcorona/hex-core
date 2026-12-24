"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { moveRadioInRtl } from "../../_shared/move-radio-in-rtl.js";
import { cn } from "../../lib/utils.js";

const ratingSymbolVariants = cva("relative inline-flex shrink-0 rounded-sm [&_svg]:size-full", {
	variants: {
		size: {
			sm: "size-6 p-0.5",
			md: "size-8 p-1",
			lg: "size-12 p-1",
		},
	},
	defaultVariants: { size: "md" },
});

/** Props for {@link Rating}. */
export interface RatingProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "children">,
		VariantProps<typeof ratingSymbolVariants> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled rating. `0` means no rating. */
	value?: number;
	/** Rating on first render when uncontrolled. Default `0`. */
	defaultValue?: number;
	/** Called with the new rating, or `0` when it is cleared. */
	onValueChange?: (value: number) => void;
	/** Number of symbols, and the highest rating. Default `5`. */
	max?: number;
	/** Allow half steps, such as 3.5. */
	allowHalf?: boolean;
	/** Show the rating as one image instead of a control. Any fraction is drawn. */
	readOnly?: boolean;
	/** Let the user remove the rating by picking it again, or with Delete or Backspace. */
	clearable?: boolean;
	/** Symbol to repeat. It is drawn outlined when empty and filled when active, so use an SVG with `stroke="currentColor"`. Default: a star. */
	icon?: React.ReactNode;
	/** Form field name. The rating is submitted under it. */
	name?: string;
	/** Disable the control. */
	disabled?: boolean;
	/** Require a rating before the surrounding form can be submitted. */
	required?: boolean;
	/** Text announced for a rating, for translation. Default: `4.5 out of 5`. */
	formatValue?: (value: number, max: number) => string;
	/** Hint read to screen reader users when `clearable` is set. */
	clearHint?: string;
}

/**
 * Default text for a rating.
 * @returns The rating in words
 */
function defaultFormatValue(value: number, max: number): string {
	return `${value} out of ${max}`;
}

/**
 * The default star symbol.
 * @returns A star outline
 */
function StarIcon() {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.75"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d="M12 2.5l2.94 5.95 6.56.96-4.75 4.63 1.12 6.54L12 17.49l-5.87 3.09 1.12-6.54L2.5 9.41l6.56-.96z" />
		</svg>
	);
}

/**
 * One symbol, filled from its start edge by `fill` (0 to 1).
 * @returns The drawn symbol, with `children` layered on top
 */
function RatingSymbol({
	fill,
	size,
	icon,
	children,
}: {
	fill: number;
	size: RatingProps["size"];
	icon: React.ReactNode;
	children?: React.ReactNode;
}) {
	return (
		<span
			data-slot="symbol"
			data-fill={fill}
			className={cn(
				ratingSymbolVariants({ size }),
				"has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
				// High contrast mode removes the ring, which is a shadow. In Tailwind 3
				// `outline-2` sets no style, so the outline is written in full.
				"forced-colors:has-[:focus-visible]:[outline:2px_solid_CanvasText] forced-colors:has-[:focus-visible]:outline-offset-2",
			)}
		>
			<span aria-hidden="true" className="relative block size-full">
				<span className="block size-full text-muted-foreground">{icon}</span>
				<span
					className="absolute inset-y-0 start-0 overflow-hidden transition-[width] duration-[var(--duration-fast,120ms)] ease-out motion-reduce:transition-none"
					style={{ width: `${fill * 100}%` }}
				>
					{/* Sized by the symbol, not the clip, so a half star is a cut star and not a squeezed one. */}
					<span
						className={cn(
							"absolute inset-y-0 start-0 block text-primary [&_svg]:fill-current",
							size === "sm" ? "w-5" : size === "lg" ? "w-10" : "w-6",
						)}
					>
						{icon}
					</span>
				</span>
			</span>
			{children}
		</span>
	);
}

/**
 * A star rating: a radio group to give one, or a single labelled image to
 * show one with `readOnly`.
 * @example
 * ```tsx
 * <Rating aria-label="Your rating" defaultValue={3.5} allowHalf clearable />
 * <Rating readOnly value={4.5} />
 * ```
 * @returns A radio group, or an image when read-only.
 */
export function Rating({
	ref,
	value: valueProp,
	defaultValue = 0,
	onValueChange,
	max = 5,
	allowHalf = false,
	readOnly = false,
	clearable = false,
	icon,
	name,
	size = "md",
	disabled = false,
	required = false,
	formatValue = defaultFormatValue,
	clearHint = "Press Delete to clear the rating.",
	className,
	onKeyDown,
	onPointerLeave,
	"aria-label": ariaLabel,
	"aria-describedby": ariaDescribedBy,
	...props
}: RatingProps) {
	const generatedName = React.useId();
	const hintId = React.useId();
	const [innerValue, setInnerValue] = React.useState(defaultValue);
	const [hovered, setHovered] = React.useState<number | null>(null);
	const value = valueProp ?? innerValue;
	const symbolsRef = React.useRef<HTMLSpanElement>(null);

	// A form reset checks whichever radio the browser holds as the default, so
	// point that at the rating to show, and bring React state back with it.
	useFormReset(symbolsRef, () => {
		const target = valueProp ?? defaultValue;
		for (const radio of symbolsRef.current?.querySelectorAll("input") ?? []) {
			radio.defaultChecked = Number(radio.value) === target;
		}
		setHovered(null);
		setInnerValue(defaultValue);
	});

	const commit = (next: number) => {
		if (valueProp === undefined) setInnerValue(next);
		onValueChange?.(next);
	};

	const symbol = icon ?? <StarIcon />;
	const shown = hovered ?? value;
	const positions = Array.from({ length: max }, (_, index) => index + 1);
	const fillOf = (position: number) => Math.min(1, Math.max(0, shown - (position - 1)));

	if (readOnly) {
		const text = formatValue(value, max);
		return (
			<div
				ref={ref}
				role="img"
				aria-label={ariaLabel ? `${ariaLabel}: ${text}` : text}
				aria-describedby={ariaDescribedBy}
				className={cn("inline-flex w-fit items-center", disabled && "opacity-50", className)}
				onKeyDown={onKeyDown}
				onPointerLeave={onPointerLeave}
				{...props}
			>
				{positions.map((position) => (
					<RatingSymbol key={position} fill={fillOf(position)} size={size} icon={symbol} />
				))}
				{name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
			</div>
		);
	}

	const canClear = clearable && !disabled;
	return (
		<div
			ref={ref}
			role="radiogroup"
			aria-label={ariaLabel}
			aria-required={required || undefined}
			aria-disabled={disabled || undefined}
			aria-describedby={cn(ariaDescribedBy, canClear && hintId) || undefined}
			className={cn(
				"inline-flex w-fit items-center rounded-md",
				"aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive",
				disabled && "opacity-50",
				className,
			)}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				moveRadioInRtl(event);
				if (event.defaultPrevented || !canClear || value === 0) return;
				if (event.key === "Delete" || event.key === "Backspace") {
					event.preventDefault();
					commit(0);
				}
			}}
			onPointerLeave={(event) => {
				onPointerLeave?.(event);
				setHovered(null);
			}}
			{...props}
		>
			<span ref={symbolsRef} className="inline-flex">
				{positions.map((position) => (
					<RatingSymbol key={position} fill={fillOf(position)} size={size} icon={symbol}>
						{(allowHalf ? [position - 0.5, position] : [position]).map((step) => (
							<label
								key={step}
								className={cn(
									"absolute inset-y-0",
									disabled ? "cursor-not-allowed" : "cursor-pointer",
									allowHalf ? "w-1/2" : "w-full",
									allowHalf && step === position ? "end-0" : "start-0",
								)}
								// Touch has no hover, so a tap must not leave a preview behind.
								onPointerEnter={(event) => {
									if (!disabled && event.pointerType !== "touch") setHovered(step);
								}}
							>
								<input
									type="radio"
									className="sr-only"
									name={name ?? generatedName}
									// Pointing `form` at no real form keeps an unnamed rating out of the form's data.
									form={name ? undefined : generatedName}
									value={step}
									checked={value === step}
									disabled={disabled}
									required={required}
									aria-label={formatValue(step, max)}
									onChange={() => commit(step)}
									onClick={() => {
										// Picking the current rating again changes nothing natively, so clear here.
										if (canClear && value === step) {
											setHovered(null);
											commit(0);
										}
									}}
								/>
							</label>
						))}
					</RatingSymbol>
				))}
			</span>
			{canClear ? (
				<span id={hintId} className="sr-only">
					{clearHint}
				</span>
			) : null}
		</div>
	);
}
