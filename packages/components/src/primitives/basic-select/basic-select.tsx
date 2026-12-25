"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link BasicSelect}. */
export interface BasicSelectProps extends Omit<
	React.ComponentProps<"select">,
	"value" | "defaultValue" | "multiple" | "size"
> {
	/** `<option>` and `<optgroup>` elements. */
	children: React.ReactNode;
	/** Controlled selected option value. */
	value?: string;
	/** Initially selected option value for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the chosen option's value. */
	onValueChange?: (value: string) => void;
	/** Text shown until something is chosen. It cannot be picked again, and its value is `""`. */
	placeholder?: string;
	/** Extra classes for the outer wrapper, for example a width. */
	className?: string;
	/** Ref to the `<select>`. Needs React 19. */
	ref?: React.Ref<HTMLSelectElement>;
}

/**
 * The browser's own `<select>` with Hex styling. Phones open their system
 * picker, and forms, autofill and validation work without extra code.
 * @example
 * ```tsx
 * <BasicSelect aria-label="Plan" name="plan" placeholder="Choose a plan">
 *   <option value="free">Free</option>
 *   <option value="pro">Pro</option>
 * </BasicSelect>
 * ```
 * @returns A styled native select with a chevron.
 */
export function BasicSelect({
	children,
	value,
	defaultValue,
	onValueChange,
	onChange,
	placeholder,
	className,
	ref,
	...props
}: BasicSelectProps) {
	const selectRef = React.useRef<HTMLSelectElement>(null);
	React.useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
		ref,
		() => selectRef.current,
		[],
	);

	// The browser resets a select to its default option, and React does not mark
	// one when the value is controlled. Without this a reset shows another option.
	React.useEffect(() => {
		if (value === undefined) return;
		for (const option of selectRef.current?.options ?? []) {
			option.defaultSelected = option.value === value;
		}
	});

	const startsEmpty = placeholder !== undefined && value === undefined;

	return (
		<div className={cn("relative w-full", className)}>
			<select
				{...props}
				ref={selectRef}
				value={value}
				defaultValue={defaultValue ?? (startsEmpty ? "" : undefined)}
				onChange={(event) => {
					onChange?.(event);
					onValueChange?.(event.currentTarget.value);
				}}
				className={cn(
					"h-[var(--control-height-md,2.5rem)] w-full appearance-none truncate rounded-md border border-input bg-background ps-[var(--space-3,0.75rem)] pe-9 text-base md:text-sm",
					"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
					"shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
					"hover:border-ring/30 hover:shadow-md",
					"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
					"disabled:cursor-not-allowed disabled:opacity-50",
					"aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
					// Muted while the placeholder is the selected option.
					"has-[option[value='']:checked]:text-muted-foreground",
					// Some systems paint the option list with these instead of their own colors.
					"[&_optgroup]:bg-popover [&_optgroup]:text-popover-foreground [&_option]:bg-popover [&_option]:text-popover-foreground",
				)}
			>
				{placeholder === undefined ? null : (
					<option value="" disabled hidden>
						{placeholder}
					</option>
				)}
				{children}
			</select>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className="pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-muted-foreground"
				aria-hidden="true"
			>
				<polyline points="6 9 12 15 18 9" />
			</svg>
		</div>
	);
}
