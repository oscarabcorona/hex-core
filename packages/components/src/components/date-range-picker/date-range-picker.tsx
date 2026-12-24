"use client";

import * as React from "react";
import { DateFormInput, isoDay, useDateState } from "../../_shared/date-control.js";
import {
	DateTriggerButton,
	calendarProps,
	clampDate,
	readDirection,
} from "../../_shared/date-popover.js";
import { readFieldLabel } from "../../_shared/field-label.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Calendar } from "../calendar/calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";

/** A finished range. Both ends are local midnight and both days are included. */
export interface DateRangeValue {
	/** First day. */
	from: Date;
	/** Last day, never before `from`. */
	to: Date;
}

/** A one-click range offered beside the calendar. */
export interface DateRangePreset {
	/** Visible name, such as "Last 7 days". */
	label: string;
	/** The range, or a function that works it out when the popover is open. */
	range: DateRangeValue | (() => DateRangeValue);
}

/** Props for the DateRangePicker component. */
export interface DateRangePickerProps {
	/** Controlled range. Pass `null` for none; leave undefined for uncontrolled use. */
	value?: DateRangeValue | null;
	/** Starting range when uncontrolled. A form reset returns to it. */
	defaultValue?: DateRangeValue | null;
	/** Called with a finished range, or `null` when cleared. Never called with half a range. */
	onValueChange?: (value: DateRangeValue | null) => void;
	/** One-click ranges listed beside the calendar. */
	presets?: DateRangePreset[];
	/** Earliest selectable day. */
	min?: Date;
	/** Latest selectable day. */
	max?: Date;
	/** Trigger text when there is no range. */
	placeholder?: string;
	/** Text of the button that empties the range. */
	clearLabel?: string;
	/** Name of the button that goes one month back. */
	previousLabel?: string;
	/** Name of the button that goes one month forward. */
	nextLabel?: string;
	/** BCP 47 locale for the trigger, month names and weekday names. */
	locale?: string;
	/** First column of the calendar, 0 for Sunday to 6 for Saturday. */
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
	/** Disable the trigger and leave the range out of form submission. */
	disabled?: boolean;
	/** Block form submission without a range, and hide the clear button. */
	required?: boolean;
	/** Form field name of the first day, submitted as `YYYY-MM-DD`. */
	startName?: string;
	/** Form field name of the last day, submitted as `YYYY-MM-DD`. */
	endName?: string;
	/** Id of the trigger button. */
	id?: string;
	/** Extra class names on the trigger. */
	className?: string;
	/** Ref to the trigger button. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Name of the control. The chosen range is added to it for screen readers. */
	"aria-label"?: string;
	/** Id of a visible label. The chosen range is added to it for screen readers. */
	"aria-labelledby"?: string;
	/** Id of hint or error text. */
	"aria-describedby"?: string;
	/** Mark the control invalid. */
	"aria-invalid"?: boolean;
}

const WIDE_QUERY = "(min-width: 768px)";

/**
 * Whether two months fit side by side. False on the server.
 * @returns True from 768 pixels
 */
function useWideScreen(): boolean {
	return React.useSyncExternalStore(
		(notify) => {
			const query = window.matchMedia(WIDE_QUERY);
			query.addEventListener("change", notify);
			return () => query.removeEventListener("change", notify);
		},
		() => window.matchMedia(WIDE_QUERY).matches,
		() => false,
	);
}

/**
 * Local midnight of the date's day.
 * @returns The date at 00:00
 */
function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

interface PresetListProps {
	presets: DateRangePreset[];
	current: DateRangeValue | null;
	min: Date | undefined;
	max: Date | undefined;
	onPick: (range: DateRangeValue) => void;
}

/**
 * The one-click ranges. A component of its own, so that preset functions run
 * only while the popover is open.
 * @returns A column of buttons, or nothing without presets
 */
function PresetList({ presets, current, min, max, onPick }: PresetListProps) {
	if (presets.length === 0) return null;
	const minKey = isoDay(min);
	const maxKey = isoDay(max);
	return (
		<div className="flex flex-wrap gap-[var(--space-1,0.25rem)] border-b border-foreground/[0.08] p-[var(--space-3,0.75rem)] md:w-40 md:flex-col md:flex-nowrap md:border-b-0 md:border-e">
			{presets.map((preset) => {
				const range = typeof preset.range === "function" ? preset.range() : preset.range;
				const from = isoDay(range.from);
				const to = isoDay(range.to);
				const active = isoDay(current?.from) === from && isoDay(current?.to) === to;
				return (
					<Button
						key={preset.label}
						variant={active ? "secondary" : "ghost"}
						size="sm"
						aria-pressed={active}
						disabled={(minKey !== "" && from < minKey) || (maxKey !== "" && to > maxKey)}
						className="justify-start font-normal"
						onClick={() => onPick({ from: startOfDay(range.from), to: startOfDay(range.to) })}
					>
						{preset.label}
					</Button>
				);
			})}
		</div>
	);
}

/**
 * Start and end date picker in one popover: two months on wide screens, one on
 * narrow ones, with optional presets.
 *
 * The first click sets one end and the second click sets the other, in either
 * order. Closing the popover before the second click keeps the previous range.
 * @returns A trigger button that opens the range calendar.
 * @example
 * ```tsx
 * <DateRangePicker aria-label="Trip dates" startName="from" endName="to" />
 * ```
 */
function DateRangePicker({
	value,
	defaultValue = null,
	onValueChange,
	presets = [],
	min,
	max,
	placeholder = "Pick a date range",
	clearLabel = "Clear",
	previousLabel = "Previous month",
	nextLabel = "Next month",
	locale = "en-US",
	weekStartsOn,
	disabled,
	required,
	startName,
	endName,
	id,
	className,
	ref,
	...ariaProps
}: DateRangePickerProps) {
	const [current, setCurrent, reset] = useDateState(value, defaultValue, onValueChange);
	const [open, setOpen] = React.useState(false);
	const [anchor, setAnchor] = React.useState<Date | null>(null);
	const [direction, setDirection] = React.useState<"ltr" | "rtl">("ltr");
	const [fieldLabel, setFieldLabel] = React.useState<string>();
	const rootRef = React.useRef<HTMLSpanElement>(null);
	const wide = useWideScreen();

	const formatter = new Intl.DateTimeFormat(locale, { calendar: "gregory", dateStyle: "medium" });
	const text = current
		? `${formatter.format(current.from)} – ${formatter.format(current.to)}`
		: placeholder;

	const handleOpenChange = (next: boolean) => {
		if (next) {
			setDirection(readDirection(rootRef.current));
			setFieldLabel(readFieldLabel(rootRef.current?.querySelector("button")));
		}
		setOpen(next);
		setAnchor(null);
	};
	const commit = (next: DateRangeValue | null) => {
		setCurrent(next);
		handleOpenChange(false);
	};
	const pickDay = (day: Date) => {
		if (!anchor) setAnchor(day);
		else commit(day < anchor ? { from: day, to: anchor } : { from: anchor, to: day });
	};

	const focusTrigger = () => rootRef.current?.querySelector("button")?.focus();

	return (
		<span ref={rootRef} className="relative inline-flex">
			<Popover open={open} onOpenChange={handleOpenChange}>
				<PopoverTrigger asChild>
					<DateTriggerButton
						ref={ref}
						id={id}
						disabled={disabled}
						text={text}
						empty={!current}
						className={cn("w-[280px]", className)}
						{...ariaProps}
					/>
				</PopoverTrigger>
				<PopoverContent
					align="start"
					dir={direction}
					aria-label={ariaProps["aria-label"] ?? fieldLabel ?? placeholder}
					aria-labelledby={ariaProps["aria-labelledby"]}
					className="w-auto max-w-[calc(100vw-1rem)] p-0"
				>
					<div className="flex flex-col md:flex-row">
						<PresetList presets={presets} current={current} min={min} max={max} onPick={commit} />
						<Calendar
							{...calendarProps({ locale, min, max, previousLabel, nextLabel })}
							dir={direction}
							mode="range"
							numberOfMonths={wide ? 2 : 1}
							defaultMonth={current?.from ?? clampDate(new Date(), min, max)}
							weekStartsOn={weekStartsOn}
							selected={anchor ? { from: anchor, to: undefined } : (current ?? undefined)}
							onSelect={(_range, day) => pickDay(day)}
							autoFocus
						/>
					</div>
					<div className="flex min-h-[calc(var(--control-height-sm,2.25rem)+1rem)] items-center justify-between gap-[var(--gap-sm,0.5rem)] border-t border-foreground/[0.08] px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)] text-sm">
						<p aria-live="polite" className="text-muted-foreground">
							{anchor ? `${formatter.format(anchor)} – …` : text}
						</p>
						{current && !required ? (
							<Button variant="ghost" size="sm" onClick={() => commit(null)}>
								{clearLabel}
							</Button>
						) : null}
					</div>
				</PopoverContent>
			</Popover>
			{startName || endName || required ? (
				<DateFormInput
					name={startName}
					value={isoDay(current?.from)}
					required={required}
					disabled={disabled}
					onFocusRequest={focusTrigger}
					onReset={reset}
				/>
			) : null}
			{endName ? (
				<input type="hidden" name={endName} value={isoDay(current?.to)} disabled={disabled} />
			) : null}
		</span>
	);
}

export { DateRangePicker };
