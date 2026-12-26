"use client";

/*
 * Trigger and calendar settings shared by the date pickers that open a popover.
 * Internal: each picker ships its own copy, and the package exports none of it.
 */

import * as React from "react";
import { cn } from "../lib/utils.js";
import { buttonVariants } from "../primitives/button/button-variants.js";

/** What {@link useDateTrigger} needs from a picker. */
interface DateTriggerOptions extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	/** The value or placeholder shown on the button. */
	text: string;
	/** Whether `text` is a placeholder. */
	empty: boolean;
	ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Calendar trigger whose accessible name holds both the label and the value.
 * A hook and not a component, so PopoverTrigger gets the `<button>` itself: React
 * 18 drops a ref handed to a function component, and the popover its anchor.
 * @returns The trigger button element
 * @internal
 */
export function useDateTrigger({
	text,
	empty,
	className,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	...props
}: DateTriggerOptions) {
	const textId = React.useId();
	return (
		<button
			type="button"
			aria-label={ariaLabel && !ariaLabelledby ? `${ariaLabel}, ${text}` : undefined}
			aria-labelledby={ariaLabelledby ? `${ariaLabelledby} ${textId}` : undefined}
			className={cn(
				buttonVariants({ variant: "outline" }),
				// A field and not a button: one edge, as on the other fields.
				"border-input shadow-xs inset-ring-0 hover:shadow-sm",
				"justify-start px-[var(--space-3,0.75rem)] text-start font-normal motion-reduce:transition-none",
				"aria-[invalid=true]:border-destructive",
				empty && "text-muted-foreground",
				className,
			)}
			{...props}
		>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className="size-4 shrink-0"
				aria-hidden="true"
			>
				<rect x="3" y="4" width="18" height="18" rx="2" />
				<path d="M16 2v4M8 2v4M3 10h18" />
			</svg>
			<span id={textId} className="truncate">
				{text}
			</span>
		</button>
	);
}

/**
 * Reading direction of an element. Popovers render in `document.body`, so the
 * direction around the trigger has to be handed to them.
 * @returns `"rtl"` or `"ltr"`; `"ltr"` without an element
 * @internal
 */
export function readDirection(element: Element | null): "ltr" | "rtl" {
	return element && getComputedStyle(element).direction === "rtl" ? "rtl" : "ltr";
}

/** What {@link calendarProps} needs from a picker. */
interface CalendarPropsOptions {
	locale: string;
	min: Date | undefined;
	max: Date | undefined;
	previousLabel: string;
	nextLabel: string;
}

/**
 * Calendar props that take month, weekday and day names from `Intl`, so no
 * locale file has to be loaded, and that disable days outside `[min, max]`.
 * @returns Formatters, labels and limits for Calendar
 * @internal
 */
export function calendarProps({ locale, min, max, previousLabel, nextLabel }: CalendarPropsOptions) {
	const format = (options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options }).format;
	const monthYear = format({ month: "long", year: "numeric" });
	return {
		formatters: { formatCaption: monthYear, formatWeekdayName: format({ weekday: "short" }) },
		labels: {
			labelGrid: monthYear,
			labelWeekday: format({ weekday: "long" }),
			labelDayButton: format({ dateStyle: "full" }),
			labelPrevious: () => previousLabel,
			labelNext: () => nextLabel,
		},
		disabled: [...(min ? [{ before: min }] : []), ...(max ? [{ after: max }] : [])],
		startMonth: min,
		endMonth: max,
	};
}

/**
 * Move a date into `[min, max]`.
 * @returns The date, or the nearest limit
 * @internal
 */
export function clampDate(date: Date, min: Date | undefined, max: Date | undefined): Date {
	if (min && date < min) return min;
	return max && date > max ? max : date;
}
