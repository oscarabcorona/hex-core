"use client";

import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { ToggleGroup, ToggleGroupItem } from "../../primitives/toggle-group/toggle-group.js";
import {
	DAY_MINUTES,
	type ScheduleEvent,
	type ScheduleTone,
	dayNumber,
	isAllDayEvent,
	layoutDay,
	layoutSpans,
	minuteOfDay,
	monthWeeks,
	slotRange,
	startOfDay,
	weekDays,
	weekStart,
} from "./schedule-layout.js";

export type { ScheduleEvent, ScheduleTone };

/** The period the schedule shows. */
export type ScheduleView = "day" | "week" | "month";

/** The empty time a user picked. */
export interface ScheduleSlot {
	/** Start of the slot. */
	start: Date;
	/** End of the slot, not included. */
	end: Date;
	/** True for a whole day picked in the month view. */
	allDay: boolean;
}

/** Every visible or spoken text that `Intl` cannot supply. */
export interface ScheduleLabels {
	/** Button that jumps to the current day. */
	today: string;
	/** Button that goes one period back. */
	previous: string;
	/** Button that goes one period forward. */
	next: string;
	/** Name of the view switcher. */
	view: string;
	/** Day view option. */
	day: string;
	/** Week view option. */
	week: string;
	/** Month view option. */
	month: string;
	/** All-day row. */
	allDay: string;
	/** Button for the events a month cell has no room for. */
	more: (count: number) => string;
}

/** Props for the Schedule component. */
export interface ScheduleProps {
	/** Events to show. Filter to roughly the visible period for large calendars. */
	events: ScheduleEvent[];
	/** Controlled day in focus. The schedule shows the period around it. */
	date?: Date;
	/**
	 * Starting day when uncontrolled. Today when omitted: server markup is then an
	 * empty frame, since the server's today can differ from the browser's.
	 */
	defaultDate?: Date;
	/** Called when navigation or the keyboard moves to another day. */
	onDateChange?: (date: Date) => void;
	/** Controlled view. */
	view?: ScheduleView;
	/** Starting view when uncontrolled. */
	defaultView?: ScheduleView;
	/** Called when the user switches views. */
	onViewChange?: (view: ScheduleView) => void;
	/** Called when an event is clicked or activated by keyboard. Without it events are plain text. */
	onEventClick?: (event: ScheduleEvent) => void;
	/** Called when an empty time or day is picked. Without it the time grid has no slots to focus. */
	onSlotSelect?: (slot: ScheduleSlot) => void;
	/** Length of one slot in the day and week views. */
	slotMinutes?: 15 | 30 | 60;
	/** First column of the week, 0 for Sunday to 6 for Saturday. */
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
	/** Hour scrolled into view when the day or week view opens. */
	scrollToHour?: number;
	/** Rows of events in a month cell before the rest collapses. */
	maxEventsPerDay?: number;
	/** Fixed current time for the today marker and the time line. The live clock when omitted. */
	now?: Date;
	/** BCP 47 locale for dates and times. */
	locale?: string;
	/** Clock style. Follows `locale` when omitted. */
	hourCycle?: "h12" | "h23";
	/** Translations for button and row texts. */
	labels?: Partial<ScheduleLabels>;
	/** Extra class names on the frame. */
	className?: string;
	/** Ref to the frame. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Name of the schedule. */
	"aria-label"?: string;
	/** Id of a heading that names the schedule. */
	"aria-labelledby"?: string;
}

const DEFAULT_LABELS: ScheduleLabels = {
	today: "Today",
	previous: "Previous",
	next: "Next",
	view: "View",
	day: "Day",
	week: "Week",
	month: "Month",
	allDay: "All day",
	more: (count) => `+${count} more`,
};

const TONE_HUES: Record<ScheduleTone, string> = {
	primary: "hsl(var(--primary))",
	neutral: "hsl(var(--muted-foreground))",
	destructive: "hsl(var(--destructive))",
	"chart-1": pickChartHue(0),
	"chart-2": pickChartHue(1),
	"chart-3": pickChartHue(2),
	"chart-4": pickChartHue(3),
	"chart-5": pickChartHue(4),
	"chart-6": pickChartHue(5),
};

/**
 * For elements that hold a formatted date or sit at a time of day. The server may
 * write a locale differently (Safari puts a space in Japanese dates that Node does
 * not) or be in another time zone. React then keeps the server's version, so all of
 * these must sit under a `hydrationKey`, which draws them again.
 */
const LOCALE_TEXT = { suppressHydrationWarning: true };

/** Width of the time gutter. */
const GUTTER = "4.5rem";

interface ScheduleFormat {
	weekday: (date: Date) => string;
	dayOfMonth: (date: Date) => string;
	monthYear: (date: Date) => string;
	mediumDate: (date: Date) => string;
	fullDate: (date: Date) => string;
	time: (date: Date) => string;
	hour: (date: Date) => string;
}

/**
 * Date formatters for one locale and clock style.
 * @returns One function per format
 */
function createFormat(locale: string, hourCycle: "h12" | "h23" | undefined): ScheduleFormat {
	const format = (options: Intl.DateTimeFormatOptions) => {
		const formatter = new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options });
		// Runtimes disagree on the space before AM / PM; a plain one keeps server and
		// browser markup equal.
		return (date: Date) => formatter.format(date).replace(/[\u202f\u00a0]/g, " ");
	};
	return {
		weekday: format({ weekday: "short" }),
		dayOfMonth: format({ day: "numeric" }),
		monthYear: format({ month: "long", year: "numeric" }),
		mediumDate: format({ dateStyle: "medium" }),
		fullDate: format({ dateStyle: "full" }),
		time: format({ timeStyle: "short", hourCycle }),
		hour: format(
			hourCycle === "h23"
				? { timeStyle: "short", hourCycle }
				: { hour: "numeric", hourCycle },
		),
	};
}

/**
 * Full spoken description of an event. It starts with the text on screen, title
 * then time, so voice control users can say what they see.
 * @returns Title, times and dates
 */
function describeEvent(event: ScheduleEvent, format: ScheduleFormat, allDayLabel: string): string {
	const lastMoment = new Date(Math.max(event.start.getTime(), event.end.getTime() - 1));
	const oneDay = dayNumber(event.start) === dayNumber(lastMoment);
	const from = format.fullDate(event.start);
	if (event.allDay) {
		const days = oneDay ? from : `${from} – ${format.fullDate(lastMoment)}`;
		return `${event.title}, ${days}, ${allDayLabel}`;
	}
	const times = `${format.time(event.start)} – ${format.time(event.end)}`;
	const dates = oneDay ? from : `${from} – ${format.fullDate(event.end)}`;
	return `${event.title}, ${times}, ${dates}`;
}

/**
 * Clock that ticks every minute. Null until mounted, so server markup never shows a time.
 * @returns The time, or null before mount
 */
function useNow(fixed: Date | undefined): Date | null {
	const [live, setLive] = React.useState<Date | null>(null);
	const isLive = fixed === undefined;
	React.useEffect(() => {
		if (!isLive) return;
		setLive(new Date());
		const timer = setInterval(() => setLive(new Date()), 60_000);
		return () => clearInterval(timer);
	}, [isLive]);
	return fixed ?? live;
}

const subscribeToNothing = () => () => {};

/**
 * Whether the markup may differ from the server's.
 * @returns False on the server and while hydrating, true after that
 */
function useHydrated(): boolean {
	return React.useSyncExternalStore(
		subscribeToNothing,
		() => true,
		() => false,
	);
}

interface EventChipProps {
	event: ScheduleEvent;
	/** Spoken description with the full date and time. */
	description: string;
	/** Time shown with the title. */
	time?: string;
	/** Put the time on its own line. */
	stacked?: boolean;
	/** Leave a repeated piece of the same event out of the tab order. */
	repeated?: boolean;
	continuesBefore?: boolean;
	continuesAfter?: boolean;
	onEventClick?: (event: ScheduleEvent) => void;
	className?: string;
}

/**
 * One drawn event: a button when it can be clicked, text otherwise.
 * @returns A button or a text block
 */
function EventChip({
	event,
	description,
	time,
	stacked,
	repeated,
	continuesBefore,
	continuesAfter,
	onEventClick,
	className,
}: EventChipProps) {
	const hue = TONE_HUES[event.tone ?? "primary"];
	const shared = {
		...LOCALE_TEXT,
		title: description,
		style: {
			backgroundColor: `color-mix(in srgb, ${hue} 18%, hsl(var(--background)))`,
			borderInlineStartColor: hue,
		},
		className: cn(
			"block w-full overflow-hidden rounded-sm border-s-[3px] px-1.5 text-start text-xs leading-6 text-foreground",
			stacked ? "flex flex-col items-stretch justify-start" : "h-6 truncate",
			continuesBefore && "rounded-s-none border-s-0",
			continuesAfter && "rounded-e-none",
			className,
		),
	};
	const content = (
		<>
			<span className={cn("font-medium", stacked && "block truncate leading-4")}>
				{event.title}
			</span>
			{time ? " " : null}
			{time ? (
				<span {...LOCALE_TEXT} className={cn(stacked && "block truncate leading-4")}>
					{time}
				</span>
			) : null}
		</>
	);
	if (!onEventClick) {
		return (
			<div {...shared} className={cn(shared.className, "relative")}>
				<span {...LOCALE_TEXT} className="sr-only">
					{description}
				</span>
				<span aria-hidden="true">{content}</span>
			</div>
		);
	}
	return (
		<button
			type="button"
			{...shared}
			aria-label={description}
			tabIndex={repeated ? -1 : undefined}
			onClick={() => onEventClick(event)}
			className={cn(
				shared.className,
				"cursor-pointer transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:shadow-md active:scale-[0.98]",
				"focus-visible:relative focus-visible:z-10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
			)}
		>
			{content}
		</button>
	);
}

interface ViewProps {
	date: Date;
	events: ScheduleEvent[];
	format: ScheduleFormat;
	labels: ScheduleLabels;
	now: Date | null;
	/** Id of the visible period title, which names the grid. */
	titleId: string;
	onEventClick?: (event: ScheduleEvent) => void;
	onSlotSelect?: (slot: ScheduleSlot) => void;
	/** Move the focused day; `focus` also moves keyboard focus there. */
	onMove: (date: Date, focus: boolean) => void;
}

interface TimeGridProps extends ViewProps {
	days: Date[];
	slotMinutes: number;
	scrollToHour: number;
}

/**
 * Day and week views: a column per day with events placed by time.
 * @returns The scrollable time grid
 */
function TimeGrid({
	date,
	days,
	events,
	format,
	labels,
	now,
	titleId,
	slotMinutes,
	scrollToHour,
	onEventClick,
	onSlotSelect,
	onMove,
}: TimeGridProps) {
	const [cursorMinute, setCursorMinute] = React.useState(
		() => Math.floor((scrollToHour * 60) / slotMinutes) * slotMinutes,
	);
	const scrollRef = React.useRef<HTMLDivElement>(null);
	const bodyRef = React.useRef<HTMLDivElement>(null);

	// Only when the view opens. Following later changes would undo user scrolling.
	const initialHour = React.useRef(scrollToHour);
	React.useEffect(() => {
		if (!scrollRef.current || !bodyRef.current) return;
		// A few pixels early, so the label of that hour is not cut off.
		scrollRef.current.scrollTop = (bodyRef.current.offsetHeight / 24) * initialHour.current - 10;
	}, []);

	const firstDay = days[0] ?? date;
	const spans = layoutSpans(events.filter(isAllDayEvent), days);
	const lanes = Math.max(0, ...spans.map((bar) => bar.lane + 1));
	const template = `${GUTTER} repeat(${days.length}, minmax(0, 1fr))`;
	// Every slot is at least 1.5rem tall, a 24px touch target.
	const hourHeight = Math.max(3, (60 / slotMinutes) * 1.5);
	const slots = Array.from({ length: DAY_MINUTES / slotMinutes }, (_, index) => index * slotMinutes);
	const nowIndex = now ? dayNumber(now) - dayNumber(firstDay) : -1;

	const pick = (day: Date, minute: number) => {
		const range = slotRange(day, minute, slotMinutes);
		if (range) onSlotSelect?.({ ...range, allDay: false });
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.altKey || event.metaKey) return;
		const { key } = event;
		if (key === "Enter" || key === " ") {
			event.preventDefault();
			pick(date, cursorMinute);
			return;
		}
		const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
		const lastSlot = DAY_MINUTES - slotMinutes;
		let day = date;
		let minute = cursorMinute;
		if (key === "ArrowRight") day = startOfDay(date, forward);
		else if (key === "ArrowLeft") day = startOfDay(date, -forward);
		else if (key === "ArrowDown") minute = Math.min(lastSlot, minute + slotMinutes);
		else if (key === "ArrowUp") minute = Math.max(0, minute - slotMinutes);
		else if (key === "PageDown") day = startOfDay(date, days.length);
		else if (key === "PageUp") day = startOfDay(date, -days.length);
		else if (key === "Home") {
			day = firstDay;
			if (event.ctrlKey) minute = 0;
		} else if (key === "End") {
			day = startOfDay(firstDay, days.length - 1);
			if (event.ctrlKey) minute = lastSlot;
		} else return;
		event.preventDefault();
		setCursorMinute(minute);
		onMove(day, true);
	};

	return (
		<div
			ref={scrollRef}
			// Without slots nothing inside may take focus, so the area itself does to
			// stay scrollable by keyboard.
			role={onSlotSelect ? undefined : "region"}
			aria-labelledby={onSlotSelect ? undefined : titleId}
			tabIndex={onSlotSelect ? undefined : 0}
			data-schedule-cursor={onSlotSelect ? undefined : true}
			className="relative max-h-[36rem] overflow-auto focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
		>
			<div className={cn(days.length > 1 && "min-w-[44rem]")}>
				<div className="sticky top-0 z-20 border-b border-foreground/[0.12] bg-background">
					<div className="grid" style={{ gridTemplateColumns: template }}>
						<span />
						{days.map((day, index) => (
							<div
								key={dayNumber(day)}
								{...LOCALE_TEXT}
								aria-current={index === nowIndex ? "date" : undefined}
								className="border-s border-foreground/[0.08] py-[var(--space-2,0.5rem)] text-center text-xs text-muted-foreground"
							>
								{format.weekday(day)}{" "}
								<span
									{...LOCALE_TEXT}
									className={cn(
										"inline-flex h-6 min-w-6 items-center justify-center rounded-full text-sm font-medium text-foreground",
										index === nowIndex && "bg-primary text-primary-foreground",
									)}
								>
									{format.dayOfMonth(day)}
								</span>
							</div>
						))}
					</div>
					{lanes > 0 ? (
						<div className="grid border-t border-foreground/[0.08]" style={{ gridTemplateColumns: template }}>
							<span className="px-[var(--space-2,0.5rem)] pt-1.5 text-end text-xs text-muted-foreground">
								{labels.allDay}
							</span>
							<ul
								aria-label={labels.allDay}
								className="col-start-2 col-end-[-1] grid gap-y-0.5 py-1"
								style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
							>
								{spans.map((bar) => (
									<li
										key={bar.event.id}
										className="min-w-0 px-0.5"
										style={{
											gridColumn: `${bar.startIndex + 1} / span ${bar.span}`,
											gridRow: bar.lane + 1,
										}}
									>
										<EventChip
											event={bar.event}
											description={describeEvent(bar.event, format, labels.allDay)}
											continuesBefore={bar.continuesBefore}
											continuesAfter={bar.continuesAfter}
											onEventClick={onEventClick}
										/>
									</li>
								))}
							</ul>
						</div>
					) : null}
				</div>
				<div ref={bodyRef} className="relative" style={{ height: `${hourHeight * 24}rem` }}>
					<div aria-hidden="true" className="absolute inset-y-0 start-0" style={{ width: GUTTER }}>
						{Array.from({ length: 23 }, (_, index) => index + 1).map((hour) => (
							<span
								key={hour}
								{...LOCALE_TEXT}
								className="absolute end-2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground"
								style={{ top: `${(hour / 24) * 100}%` }}
							>
								{/* A fixed date, so a clock change cannot repeat or skip an hour label. */}
								{format.hour(new Date(2026, 0, 1, hour))}
							</span>
						))}
					</div>
					<div
						role={onSlotSelect ? "grid" : undefined}
						aria-labelledby={onSlotSelect ? titleId : undefined}
						aria-hidden={onSlotSelect ? undefined : true}
						onKeyDown={onSlotSelect ? handleKeyDown : undefined}
						className="absolute inset-y-0 end-0 flex flex-col"
						style={{ insetInlineStart: GUTTER }}
					>
						{slots.map((minute) => (
							<div
								key={minute}
								role={onSlotSelect ? "row" : undefined}
								className={cn(
									"grid flex-1 border-b",
									(minute + slotMinutes) % 60 === 0
										? "border-foreground/[0.12]"
										: "border-foreground/[0.05]",
								)}
								style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
							>
								{days.map((day) => {
									const line = "border-s border-foreground/[0.08]";
									if (!onSlotSelect) return <div key={dayNumber(day)} className={line} />;
									const range = slotRange(day, minute, slotMinutes);
									const isCursor =
										minute === cursorMinute && dayNumber(day) === dayNumber(date);
									return (
										<div
											key={dayNumber(day)}
											{...LOCALE_TEXT}
											role="gridcell"
											tabIndex={isCursor ? 0 : -1}
											data-schedule-cursor={isCursor || undefined}
											aria-disabled={range ? undefined : true}
											aria-label={
												range
													? `${format.fullDate(day)}, ${format.time(range.start)}`
													: format.fullDate(day)
											}
											onClick={() => {
												// The click itself focuses the slot.
												setCursorMinute(minute);
												onMove(day, false);
												pick(day, minute);
											}}
											className={cn(
												line,
												"scroll-mt-28 focus-visible:outline-hidden transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
												"focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
												range ? "cursor-pointer hover:bg-accent" : "bg-muted",
											)}
										/>
									);
								})}
							</div>
						))}
					</div>
					<div
						className="pointer-events-none absolute inset-y-0 end-0 grid"
						style={{
							insetInlineStart: GUTTER,
							gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
						}}
					>
						{days.map((day, index) => {
							const segments = layoutDay(events, day);
							return (
								<div key={dayNumber(day)} className="relative">
									{segments.length > 0 ? (
										<ul {...LOCALE_TEXT} aria-label={format.fullDate(day)}>
											{segments.map(({ event, startMinute, endMinute, column, columns }) => (
												<li
													key={event.id}
													{...LOCALE_TEXT}
													className="pointer-events-auto absolute p-px"
													style={{
														top: `${(startMinute / DAY_MINUTES) * 100}%`,
														height: `${((endMinute - startMinute) / DAY_MINUTES) * 100}%`,
														insetInlineStart: `${(column / columns) * 100}%`,
														width: `${100 / columns}%`,
													}}
												>
													<EventChip
														event={event}
														description={describeEvent(event, format, labels.allDay)}
														time={
															endMinute - startMinute >= 45
																? `${format.time(event.start)} – ${format.time(event.end)}`
																: undefined
														}
														stacked
														onEventClick={onEventClick}
														className="h-full py-0.5"
													/>
												</li>
											))}
										</ul>
									) : null}
									{now && index === nowIndex ? (
										<div
											{...LOCALE_TEXT}
											aria-hidden="true"
											data-schedule-now=""
											className="absolute inset-x-0 h-0.5 bg-destructive"
											style={{ top: `${(minuteOfDay(now) / DAY_MINUTES) * 100}%` }}
										/>
									) : null}
								</div>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
}

interface MonthGridProps extends ViewProps {
	weekStartsOn: number;
	maxEventsPerDay: number;
	/** Open the day view on a date. */
	onOpenDay: (date: Date) => void;
}

/**
 * Month view: a grid of days with stacked event bars.
 * @returns The month grid
 */
function MonthGrid({
	date,
	events,
	format,
	labels,
	now,
	titleId,
	weekStartsOn,
	maxEventsPerDay,
	onEventClick,
	onSlotSelect,
	onMove,
	onOpenDay,
}: MonthGridProps) {
	const weeks = monthWeeks(date, weekStartsOn);

	const activate = (day: Date) => {
		if (onSlotSelect) {
			onMove(day, false);
			onSlotSelect({ start: day, end: startOfDay(day, 1), allDay: true });
		} else {
			onOpenDay(day);
		}
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.altKey || event.metaKey) return;
		if (!(event.target instanceof Element && event.target.closest("[data-schedule-day]"))) return;
		const { key } = event;
		const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
		const firstDay = weekStart(date, weekStartsOn);
		let day: Date;
		if (key === "ArrowRight") day = startOfDay(date, forward);
		else if (key === "ArrowLeft") day = startOfDay(date, -forward);
		else if (key === "ArrowDown") day = startOfDay(date, 7);
		else if (key === "ArrowUp") day = startOfDay(date, -7);
		else if (key === "PageDown") day = shiftMonth(date, 1);
		else if (key === "PageUp") day = shiftMonth(date, -1);
		else if (key === "Home") day = firstDay;
		else if (key === "End") day = startOfDay(firstDay, 6);
		else return;
		event.preventDefault();
		onMove(day, true);
	};

	return (
		<div role="grid" aria-labelledby={titleId} onKeyDown={handleKeyDown}>
			<div role="row" className="grid grid-cols-7 border-b border-foreground/[0.12]">
				{weekDays(date, weekStartsOn).map((day) => (
					<div
						key={day.getDay()}
						{...LOCALE_TEXT}
						role="columnheader"
						className="truncate py-[var(--space-2,0.5rem)] text-center text-xs font-medium text-muted-foreground"
					>
						{format.weekday(day)}
					</div>
				))}
			</div>
			{weeks.map((week) => {
				const bars = layoutSpans(events, week);
				return (
					<div
						key={week[0]?.getTime()}
						role="row"
						className="grid grid-cols-7 border-b border-foreground/[0.08] last:border-b-0"
					>
						{week.map((day, index) => {
							const isCursor = dayNumber(day) === dayNumber(date);
							const isToday = now !== null && dayNumber(day) === dayNumber(now);
							const dayBars = bars.filter(
								(bar) => bar.startIndex <= index && index < bar.startIndex + bar.span,
							);
							const visible = dayBars.filter((bar) => bar.lane < maxEventsPerDay);
							const hidden = dayBars.length - visible.length;
							return (
								<div
									key={dayNumber(day)}
									role="gridcell"
									onClick={(event) => {
										const target = event.target;
										if (target instanceof Element && !target.closest("button")) activate(day);
									}}
									className={cn(
										"min-h-28 min-w-0 cursor-pointer border-s border-foreground/[0.08] pb-1 first:border-s-0",
										"transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-accent/50 motion-reduce:transition-none",
										day.getMonth() !== date.getMonth() && "bg-muted/50",
									)}
								>
									<button
										type="button"
										{...LOCALE_TEXT}
										data-schedule-day=""
										data-schedule-cursor={isCursor || undefined}
										tabIndex={isCursor ? 0 : -1}
										aria-label={format.fullDate(day)}
										aria-current={isToday ? "date" : undefined}
										onClick={() => activate(day)}
										className={cn(
											"m-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs tabular-nums",
											"transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-accent hover:shadow-sm active:scale-[0.98] motion-reduce:transition-none",
											"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
											day.getMonth() !== date.getMonth() && "text-muted-foreground",
											isToday &&
												"bg-primary font-medium text-primary-foreground hover:bg-primary/90",
										)}
									>
										{format.dayOfMonth(day)}
									</button>
									{visible.length > 0 ? (
										<ul className="grid auto-rows-[1.5rem] gap-y-0.5">
											{visible.map((bar) => {
												const isFirst = bar.startIndex === index;
												const isLast = bar.startIndex + bar.span - 1 === index;
												const before = !isFirst || bar.continuesBefore;
												const after = !isLast || bar.continuesAfter;
												return (
													<li
														key={bar.event.id}
														className={cn("min-w-0", !before && "ps-0.5", !after && "pe-0.5")}
														style={{ gridRow: bar.lane + 1 }}
													>
														<EventChip
															event={bar.event}
															description={describeEvent(bar.event, format, labels.allDay)}
															time={
																isAllDayEvent(bar.event) ? undefined : format.time(bar.event.start)
															}
															repeated={!isFirst}
															continuesBefore={before}
															continuesAfter={after}
															onEventClick={onEventClick}
														/>
													</li>
												);
											})}
										</ul>
									) : null}
									{hidden > 0 ? (
										<button
											type="button"
											{...LOCALE_TEXT}
											aria-label={`${labels.more(hidden)}, ${format.fullDate(day)}`}
											onClick={() => onOpenDay(day)}
											className={cn(
												"mt-0.5 block h-6 w-full truncate rounded-sm px-1.5 text-start text-xs text-muted-foreground",
												"transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-accent hover:text-accent-foreground active:scale-[0.98] motion-reduce:transition-none",
												"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
											)}
										>
											{/* Isolated, or "+3" turns into "3+" in right-to-left pages. */}
											<bdi>{labels.more(hidden)}</bdi>
										</button>
									) : null}
								</div>
							);
						})}
					</div>
				);
			})}
		</div>
	);
}

/**
 * Same day of another month, or its last day when that month is shorter.
 * @returns Local midnight of the new day
 */
function shiftMonth(date: Date, months: number): Date {
	const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
	return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), last));
}

/**
 * Whether a string names a view.
 * @returns Whether it is a view
 */
function isScheduleView(value: string): value is ScheduleView {
	return value === "day" || value === "week" || value === "month";
}

/**
 * Direction arrow for the period buttons.
 * @returns A decorative icon
 */
function Arrow({ d }: { d: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="rtl:-scale-x-100"
			aria-hidden="true"
		>
			<path d={d} />
		</svg>
	);
}

/**
 * Event calendar with day, week and month views.
 *
 * Overlapping events share the width of their day, events of a day or longer go
 * to an all-day row, and empty slots can be picked by pointer or keyboard.
 * Events cannot be dragged or resized.
 * @returns A toolbar with navigation and views above the calendar grid.
 * @example
 * ```tsx
 * <Schedule
 *   aria-label="Team calendar"
 *   defaultDate={new Date(2026, 11, 24)}
 *   events={[
 *     {
 *       id: "standup",
 *       title: "Standup",
 *       start: new Date(2026, 11, 24, 9),
 *       end: new Date(2026, 11, 24, 9, 30),
 *     },
 *   ]}
 *   onEventClick={(event) => openEvent(event.id)}
 * />
 * ```
 */
function Schedule({
	events,
	date: dateProp,
	defaultDate,
	onDateChange,
	view: viewProp,
	defaultView = "week",
	onViewChange,
	onEventClick,
	onSlotSelect,
	slotMinutes = 30,
	weekStartsOn = 0,
	scrollToHour = 8,
	maxEventsPerDay = 3,
	now: nowProp,
	locale = "en-US",
	hourCycle,
	labels: labelOverrides,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
}: ScheduleProps) {
	const [innerDate, setInnerDate] = React.useState(() => defaultDate ?? nowProp ?? new Date());
	const [hasFixedStart] = React.useState(() => Boolean(defaultDate ?? nowProp));
	const hydrated = useHydrated();
	const isReady = hydrated || hasFixedStart || dateProp !== undefined;
	// A new key once hydrated replaces the server's times with the browser's.
	const hydrationKey = hydrated ? "browser" : "server";
	const [innerView, setInnerView] = React.useState(defaultView);
	const rawDate = dateProp ?? innerDate;
	const date = startOfDay(rawDate);
	const view = viewProp ?? innerView;
	const now = useNow(nowProp);
	const labels = { ...DEFAULT_LABELS, ...labelOverrides };
	const format = React.useMemo(() => createFormat(locale, hourCycle), [locale, hourCycle]);
	const titleId = React.useId();

	const gridRef = React.useRef<HTMLDivElement>(null);
	const focusCursor = React.useRef(false);
	// Renders even when the cursor cannot move further, so a request to focus it
	// never waits for some later, unrelated render.
	const [, renderForFocus] = React.useReducer((count: number) => count + 1, 0);
	React.useEffect(() => {
		if (!focusCursor.current) return;
		focusCursor.current = false;
		gridRef.current?.querySelector<HTMLElement>("[data-schedule-cursor]")?.focus();
	});

	const moveTo = (next: Date, focus: boolean) => {
		focusCursor.current = focus;
		if (focus) renderForFocus();
		if (dayNumber(next) === dayNumber(date)) return;
		setInnerDate(next);
		onDateChange?.(next);
	};
	const changeView = (next: ScheduleView) => {
		if (next === view) return;
		setInnerView(next);
		onViewChange?.(next);
	};
	const shift = (direction: 1 | -1) => {
		if (view === "month") moveTo(shiftMonth(date, direction), false);
		else moveTo(startOfDay(date, direction * (view === "week" ? 7 : 1)), false);
	};

	const days = view === "week" ? weekDays(date, weekStartsOn) : [date];
	const firstDay = days[0] ?? date;
	const titles: Record<ScheduleView, string> = {
		day: format.fullDate(date),
		week: `${format.mediumDate(firstDay)} – ${format.mediumDate(startOfDay(firstDay, days.length - 1))}`,
		month: format.monthYear(date),
	};
	const viewProps: ViewProps = {
		date,
		events,
		format,
		labels,
		now,
		titleId,
		onEventClick,
		onSlotSelect,
		onMove: moveTo,
	};

	return (
		<div
			ref={ref}
			role="group"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby}
			aria-busy={!isReady || undefined}
			className={cn(
				"w-full overflow-hidden rounded-md border border-foreground/[0.08] bg-background text-foreground shadow-sm",
				!isReady && "min-h-[36rem]",
				className,
			)}
		>
			{isReady ? (
				<>
					<div className="flex flex-wrap items-center gap-[var(--gap-sm,0.5rem)] border-b border-foreground/[0.12] p-[var(--space-3,0.75rem)]">
						<Button variant="outline" size="sm" onClick={() => moveTo(nowProp ?? new Date(), false)}>
							{labels.today}
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={labels.previous}
							onClick={() => shift(-1)}
						>
							<Arrow d="m15 18-6-6 6-6" />
						</Button>
						<Button variant="ghost" size="icon" aria-label={labels.next} onClick={() => shift(1)}>
							<Arrow d="m9 18 6-6-6-6" />
						</Button>
						<div
							key={hydrationKey}
							id={titleId}
							{...LOCALE_TEXT}
							aria-live="polite"
							className="me-auto text-sm font-semibold"
						>
							{titles[view]}
						</div>
						<ToggleGroup
							type="single"
							size="sm"
							aria-label={labels.view}
							value={view}
							onValueChange={(next: string) => {
								if (isScheduleView(next)) changeView(next);
							}}
						>
							<ToggleGroupItem value="day">{labels.day}</ToggleGroupItem>
							<ToggleGroupItem value="week">{labels.week}</ToggleGroupItem>
							<ToggleGroupItem value="month">{labels.month}</ToggleGroupItem>
						</ToggleGroup>
					</div>
					<div key={hydrationKey} ref={gridRef}>
						{view === "month" ? (
							<MonthGrid
								{...viewProps}
								weekStartsOn={weekStartsOn}
								maxEventsPerDay={maxEventsPerDay}
								onOpenDay={(day) => {
									moveTo(day, true);
									changeView("day");
								}}
							/>
						) : (
							<TimeGrid
								key={view}
								{...viewProps}
								days={days}
								slotMinutes={slotMinutes}
								scrollToHour={scrollToHour}
							/>
						)}
					</div>
				</>
			) : null}
		</div>
	);
}

export { Schedule };
