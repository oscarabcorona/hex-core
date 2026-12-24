"use client";

import * as React from "react";
import {
	DateFormInput,
	DateSegmentInput,
	dateFieldName,
	isoDay,
	useDateState,
} from "../../_shared/date-control.js";
import {
	calendarProps,
	clampDate,
	readDirection,
	useDateTrigger,
} from "../../_shared/date-popover.js";
import { readFieldLabel } from "../../_shared/field-label.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Calendar } from "../calendar/calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";

/** Props for the DateTimePicker component. */
export interface DateTimePickerProps {
	/** Controlled date and time. Pass `null` for none; leave undefined for uncontrolled use. */
	value?: Date | null;
	/** Starting value when uncontrolled. A form reset returns to it. */
	defaultValue?: Date | null;
	/** Called with one Date holding both the day and the time, or `null` when cleared. */
	onValueChange?: (value: Date | null) => void;
	/** Earliest allowed moment. An earlier choice moves to it. With AM / PM, a typed hour outside the limits takes the other half of the day when that is allowed. */
	min?: Date;
	/** Latest allowed moment. A later choice moves to it. */
	max?: Date;
	/** Clock style: `h12` with AM / PM or `h23` from 00 to 23. Follows `locale` when omitted. */
	hourCycle?: "h12" | "h23";
	/** Minutes added or removed by the Up and Down keys. */
	minuteStep?: number;
	/** Time given to the first day picked, as 24-hour `HH:MM`. */
	defaultTime?: string;
	/** Name of the button that goes one month back. */
	previousLabel?: string;
	/** Name of the button that goes one month forward. */
	nextLabel?: string;
	/** BCP 47 locale for the trigger, calendar and time labels. */
	locale?: string;
	/** First column of the calendar, 0 for Sunday to 6 for Saturday. */
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
	/** Trigger text when there is no value. */
	placeholder?: string;
	/** Text of the button that empties the value. */
	clearLabel?: string;
	/** Text of the button that closes the popover. */
	doneLabel?: string;
	/** Disable the trigger and leave the value out of form submission. */
	disabled?: boolean;
	/** Block form submission without a value, and hide the clear button. */
	required?: boolean;
	/** Form field name. Submits local time as `YYYY-MM-DDTHH:MM`. */
	name?: string;
	/** Id of the trigger button. */
	id?: string;
	/** Extra class names on the trigger. */
	className?: string;
	/** Ref to the trigger button. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Name of the control. The chosen value is added to it for screen readers. */
	"aria-label"?: string;
	/** Id of a visible label. The chosen value is added to it for screen readers. */
	"aria-labelledby"?: string;
	/** Id of hint or error text. */
	"aria-describedby"?: string;
	/** Mark the control invalid. */
	"aria-invalid"?: boolean;
}

/**
 * Minutes since midnight for `HH:MM`; 0 when the text is not a time.
 * @returns 0 to 1439
 */
function parseTime(text: string): number {
	const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text);
	return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

/**
 * A day at a time given in minutes since midnight.
 * @returns The new date
 */
function atTime(day: Date, dayMinutes: number): Date {
	const next = new Date(day);
	next.setHours(0, dayMinutes, 0, 0);
	return next;
}

/**
 * The locale's word for morning or afternoon.
 * @returns The localized AM or PM
 */
function dayPeriodName(locale: string, hour: number): string {
	const parts = new Intl.DateTimeFormat(locale, {
		hour: "numeric",
		hourCycle: "h12",
	}).formatToParts(new Date(2026, 0, 1, hour));
	return parts.find((part) => part.type === "dayPeriod")?.value ?? (hour < 12 ? "AM" : "PM");
}

/**
 * Pick a day and a time in one popover and get one Date back.
 *
 * The time is typed or stepped in hour and minute segments, because the native
 * time input always follows the device clock and cannot honor `hourCycle`.
 * @returns A trigger button that opens a calendar with a time row.
 * @example
 * ```tsx
 * <DateTimePicker aria-label="Starts at" name="startsAt" hourCycle="h23" />
 * ```
 */
function DateTimePicker({
	value,
	defaultValue = null,
	onValueChange,
	min,
	max,
	hourCycle,
	minuteStep = 1,
	defaultTime = "00:00",
	previousLabel = "Previous month",
	nextLabel = "Next month",
	locale = "en-US",
	weekStartsOn,
	placeholder = "Pick a date and time",
	clearLabel = "Clear",
	doneLabel = "Done",
	disabled,
	required,
	name,
	id,
	className,
	ref,
	...ariaProps
}: DateTimePickerProps) {
	const [current, setCurrent, reset] = useDateState(value, defaultValue, onValueChange);
	const [open, setOpen] = React.useState(false);
	// Time chosen before a day exists. Once there is a value, the value holds it.
	const [pendingMinutes, setPendingMinutes] = React.useState(() => parseTime(defaultTime));
	const [direction, setDirection] = React.useState<"ltr" | "rtl">("ltr");
	const [fieldLabel, setFieldLabel] = React.useState<string>();
	const rootRef = React.useRef<HTMLSpanElement>(null);

	const twelveHour =
		new Intl.DateTimeFormat(locale, { hour: "numeric", hourCycle }).resolvedOptions().hour12;
	// Runtimes disagree on the word between date and time and on the space before
	// AM / PM. Joining the two here keeps server and browser markup equal.
	const format = (options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options })
			.format(current ?? 0)
			.replace(/[\u202f\u00a0]/g, " ");
	const text = current
		? `${format({ dateStyle: "medium" })}, ${format({ timeStyle: "short", hourCycle })}`
		: placeholder;

	const minutes = current ? current.getHours() * 60 + current.getMinutes() : pendingMinutes;
	const hour = Math.floor(minutes / 60);
	const minute = minutes % 60;

	const commit = (day: Date, dayMinutes: number) => {
		setCurrent(clampDate(atTime(day, dayMinutes), min, max));
	};
	const setTime = (nextMinutes: number) => {
		setPendingMinutes(nextMinutes);
		if (current) commit(current, nextMinutes);
	};
	const setMinute = (next: number | null) => {
		if (next === null) return;
		if (current) {
			// Moving by the difference stays in the same one of two repeated hours.
			const seconds = current.getSeconds() * 1000 + current.getMilliseconds();
			const moved = new Date(current.getTime() - seconds + (next - minute) * 60_000);
			if (moved.getMinutes() === next) {
				setPendingMinutes(hour * 60 + next);
				setCurrent(clampDate(moved, min, max));
				return;
			}
		}
		setTime(hour * 60 + next);
	};
	const period = twelveHour ? 12 : 24;
	/** Set the hour on the clock face. `reach` is how far, in minutes, it may move to change AM / PM. */
	const setHour = (next: number, reach: number) => {
		const chosen = (hour - (hour % period) + (next % period)) * 60 + minute;
		const otherHalf = (chosen + 720) % 1440;
		const allowed = (dayMinutes: number) => {
			if (!current) return true;
			const time = atTime(current, dayMinutes);
			return clampDate(time, min, max) === time;
		};
		// With limits from 9 to 17, typing 1 can only mean 1 PM.
		const useOther =
			twelveHour &&
			Math.abs(otherHalf - minutes) < reach &&
			!allowed(chosen) &&
			allowed(otherHalf);
		setTime(useOther ? otherHalf : chosen);
	};
	const stepHour = (next: number) => {
		// A skipped hour turns into the one after it, so stepping down onto it would
		// stay in place. Go one further.
		const target = hour - (hour % period) + (next % period);
		const skipped =
			current && target !== hour && atTime(current, target * 60 + minute).getHours() === hour;
		// Half a turn of the clock: 11 AM may step on to 12 PM, but 9 AM may not step
		// down to 8 PM. That one stops at the limit.
		setHour(skipped ? next + period - 1 : next, 360);
	};

	const hourLabel = dateFieldName(locale, "hour");
	const minuteLabel = dateFieldName(locale, "minute");

	const trigger = useDateTrigger({
		ref,
		id,
		disabled,
		text,
		empty: !current,
		className: cn("w-[260px]", className),
		...ariaProps,
	});

	return (
		<span ref={rootRef} className="relative inline-flex">
			<Popover
				open={open}
				onOpenChange={(next) => {
					if (next) {
						setDirection(readDirection(rootRef.current));
						setFieldLabel(readFieldLabel(rootRef.current?.querySelector("button")));
					}
					setOpen(next);
				}}
			>
				<PopoverTrigger asChild>{trigger}</PopoverTrigger>
				<PopoverContent
					align="start"
					dir={direction}
					aria-label={ariaProps["aria-label"] ?? fieldLabel ?? placeholder}
					aria-labelledby={ariaProps["aria-labelledby"]}
					className="w-auto max-w-[calc(100vw-1rem)] p-0"
				>
					<Calendar
						{...calendarProps({ locale, min, max, previousLabel, nextLabel })}
						dir={direction}
						mode="single"
						defaultMonth={current ?? clampDate(new Date(), min, max)}
						weekStartsOn={weekStartsOn}
						selected={current ?? undefined}
						onSelect={(_date, day) => commit(day, minutes)}
						autoFocus
					/>
					<div className="flex items-center justify-between gap-[var(--gap-sm,0.5rem)] border-t border-foreground/[0.08] p-[var(--space-3,0.75rem)]">
						<div
							data-segment-group=""
							// Clock times read hour first in right-to-left text too.
							dir="ltr"
							role="group"
							aria-label={`${hourLabel}, ${minuteLabel}`}
							className={cn(
								"inline-flex h-[var(--control-height-sm,2.25rem)] items-center rounded-md border border-input bg-background px-[var(--space-1,0.25rem)] text-base shadow-sm inset-ring-1 inset-ring-foreground/[0.06] md:text-sm",
								"transition-all duration-[var(--duration-normal,200ms)] ease-out hover:shadow-md motion-reduce:transition-none",
								"focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
							)}
						>
							<DateSegmentInput
								label={hourLabel}
								value={twelveHour ? hour % 12 || 12 : hour}
								min={twelveHour ? 1 : 0}
								max={twelveHour ? 12 : 23}
								digits={2}
								pageStep={3}
								placeholder="--"
								getStart={() => 1}
								onType={(next) => {
									if (next !== null) setHour(next, 1440);
								}}
								onStep={stepHour}
							/>
							<span aria-hidden="true" className="text-muted-foreground">
								:
							</span>
							<DateSegmentInput
								label={minuteLabel}
								value={minute}
								min={0}
								max={59}
								digits={2}
								step={minuteStep}
								pageStep={15}
								placeholder="--"
								getStart={() => 0}
								onType={setMinute}
							/>
							{twelveHour ? (
								<select
									data-segment=""
									aria-label={dateFieldName(locale, "dayPeriod")}
									value={hour < 12 ? "am" : "pm"}
									onChange={(event) =>
										setTime((minutes % 720) + (event.target.value === "pm" ? 720 : 0))
									}
									className="h-7 cursor-pointer rounded-sm bg-background px-[var(--space-1,0.25rem)] text-base focus-visible:outline-hidden transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:text-sm"
								>
									<option value="am">{dayPeriodName(locale, 9)}</option>
									<option value="pm">{dayPeriodName(locale, 15)}</option>
								</select>
							) : null}
						</div>
						<div className="flex gap-[var(--space-1,0.25rem)]">
							{current && !required ? (
								<Button
									variant="ghost"
									size="sm"
									onClick={() => {
										setCurrent(null);
										setOpen(false);
									}}
								>
									{clearLabel}
								</Button>
							) : null}
							<Button size="sm" onClick={() => setOpen(false)}>
								{doneLabel}
							</Button>
						</div>
					</div>
				</PopoverContent>
			</Popover>
			{name || required ? (
				<DateFormInput
					name={name}
					// Local time, in the format of a native datetime-local input.
					value={current ? `${isoDay(current)}T${current.toTimeString().slice(0, 5)}` : ""}
					required={required}
					disabled={disabled}
					onFocusRequest={() => rootRef.current?.querySelector("button")?.focus()}
					onReset={reset}
				/>
			) : null}
		</span>
	);
}

export { DateTimePicker };
