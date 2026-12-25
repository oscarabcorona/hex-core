/**
 * Layout math for the Schedule component. Pure functions with no React and no
 * DOM, so every rule here is unit tested.
 *
 * Positions use wall-clock time: 14:00 sits at the same height every day, also
 * on the 23 and 25 hour days of a daylight-saving change.
 */

/** Color of an event. Pair it with a clear title: color alone carries no meaning. */
export type ScheduleTone =
	| "primary"
	| "neutral"
	| "destructive"
	| "chart-1"
	| "chart-2"
	| "chart-3"
	| "chart-4"
	| "chart-5"
	| "chart-6";

/** One event on the schedule. */
export interface ScheduleEvent {
	/** Stable unique id. */
	id: string;
	/** Visible name. */
	title: string;
	/** When the event starts. */
	start: Date;
	/**
	 * When the event ends, not included: an event that ends at midnight does not
	 * touch the next day.
	 */
	end: Date;
	/** Event color. Defaults to `primary`. */
	tone?: ScheduleTone;
	/** Show in the all-day row and ignore the time of day. */
	allDay?: boolean;
}

/** Part of a timed event that falls on one day. Minutes count from midnight. */
export interface DaySegment {
	event: ScheduleEvent;
	startMinute: number;
	endMinute: number;
	/** Zero-based position among overlapping events. */
	column: number;
	/** How many columns the overlapping events share. */
	columns: number;
}

/** Horizontal bar of an event across a run of days. */
export interface SpanSegment {
	event: ScheduleEvent;
	/** Index of the first covered day in the run. */
	startIndex: number;
	/** Number of covered days. */
	span: number;
	/** Zero-based stacking row. */
	lane: number;
	/** The event started before the run. */
	continuesBefore: boolean;
	/** The event goes on after the run. */
	continuesAfter: boolean;
}

/** Minutes in a wall-clock day. */
export const DAY_MINUTES = 24 * 60;

/**
 * Same wall-clock time, a number of days later or earlier.
 * @param date - Starting moment
 * @param days - Days to add; negative goes back
 * @returns The moved date
 */
export function addDays(date: Date, days: number): Date {
	return new Date(
		date.getFullYear(),
		date.getMonth(),
		date.getDate() + days,
		date.getHours(),
		date.getMinutes(),
		date.getSeconds(),
		date.getMilliseconds(),
	);
}

/**
 * First moment of a local day. Built from the calendar day alone: moving a date by
 * whole days would keep the 1:00 start of a day whose midnight the clock skips.
 * @param date - Any moment of the day
 * @param offset - Days to add; negative goes back
 * @returns The start of that day
 */
export function startOfDay(date: Date, offset = 0): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

/**
 * Whole-number index of a local calendar day. Neighbouring days always differ by
 * exactly 1, which subtracting timestamps does not give on a clock change.
 * @param date - Any moment of the day
 * @returns Days since 1 January 1970
 */
export function dayNumber(date: Date): number {
	return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

/**
 * Wall-clock minutes since midnight.
 * @param date - Any moment
 * @returns 0 to 1439
 */
export function minuteOfDay(date: Date): number {
	return date.getHours() * 60 + date.getMinutes();
}

/**
 * First day of the week that holds a date.
 * @param date - Any moment of the week
 * @param weekStartsOn - First day, 0 for Sunday to 6 for Saturday
 * @returns The start of that day
 */
export function weekStart(date: Date, weekStartsOn: number): Date {
	return startOfDay(date, -((date.getDay() - weekStartsOn + 7) % 7));
}

/**
 * The seven days of the week that holds a date.
 * @param date - Any moment of the week
 * @param weekStartsOn - First day, 0 for Sunday to 6 for Saturday
 * @returns The start of each day
 */
export function weekDays(date: Date, weekStartsOn: number): Date[] {
	const start = weekStart(date, weekStartsOn);
	return Array.from({ length: 7 }, (_, index) => startOfDay(start, index));
}

/**
 * Full weeks that cover the month of a date.
 * @param date - Any moment of the month
 * @param weekStartsOn - First day, 0 for Sunday to 6 for Saturday
 * @returns Four to six weeks of seven days
 */
export function monthWeeks(date: Date, weekStartsOn: number): Date[][] {
	const lastDay = dayNumber(new Date(date.getFullYear(), date.getMonth() + 1, 0));
	const weeks: Date[][] = [];
	let start = weekStart(new Date(date.getFullYear(), date.getMonth(), 1), weekStartsOn);
	while (dayNumber(start) <= lastDay) {
		weeks.push(weekDays(start, weekStartsOn));
		start = startOfDay(start, 7);
	}
	return weeks;
}

/**
 * Whether an event belongs in the all-day row: it is marked all-day, or it lasts
 * a calendar day or longer.
 * @param event - The event
 * @returns True for the all-day row, false for the time grid
 */
export function isAllDayEvent(event: ScheduleEvent): boolean {
	return event.allDay === true || event.end >= addDays(event.start, 1);
}

/**
 * First and last day number an event touches. An end before the start counts as the start.
 * @param event - The event
 * @returns Both day numbers, included
 */
function eventDays(event: ScheduleEvent): { first: number; last: number } {
	const lastMoment = new Date(Math.max(event.start.getTime(), event.end.getTime() - 1));
	return { first: dayNumber(event.start), last: dayNumber(lastMoment) };
}

/**
 * Place the timed events of one day, side by side where they overlap.
 * @param events - Every event; all-day ones and other days are skipped
 * @param day - Any moment of the day
 * @param minMinutes - Shortest drawn event, so short ones stay readable and still never cover each other
 * @returns Segments ordered by start, longest first
 */
export function layoutDay(
	events: readonly ScheduleEvent[],
	day: Date,
	minMinutes = 30,
): DaySegment[] {
	const today = dayNumber(day);
	const segments: DaySegment[] = [];

	for (const event of events) {
		if (isAllDayEvent(event)) continue;
		const { first, last } = eventDays(event);
		if (first > today || last < today) continue;
		const start = first < today ? 0 : minuteOfDay(event.start);
		// `last` is this day but `end` may be the midnight that closes it.
		const end = dayNumber(event.end) > today ? DAY_MINUTES : minuteOfDay(event.end);
		const startMinute = Math.min(start, DAY_MINUTES - minMinutes);
		segments.push({
			event,
			startMinute,
			// An event across the repeated autumn hour can end at an earlier wall time.
			endMinute: Math.max(end, startMinute + minMinutes),
			column: 0,
			columns: 1,
		});
	}
	segments.sort((a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute);

	// A cluster is a run of events linked by overlaps. Its events share one width.
	let cluster: DaySegment[] = [];
	let columnEnds: number[] = [];
	const closeCluster = () => {
		for (const segment of cluster) segment.columns = columnEnds.length;
		cluster = [];
		columnEnds = [];
	};
	for (const segment of segments) {
		if (columnEnds.every((end) => end <= segment.startMinute)) closeCluster();
		const free = columnEnds.findIndex((end) => end <= segment.startMinute);
		segment.column = free === -1 ? columnEnds.length : free;
		columnEnds[segment.column] = segment.endMinute;
		cluster.push(segment);
	}
	closeCluster();
	return segments;
}

/**
 * Stack events as bars over a run of consecutive days. Used by the all-day row
 * and by each week of the month view.
 * @param events - Events to place; those outside the run are skipped
 * @param days - Consecutive days
 * @returns Bars ordered by lane priority: earlier start, then longer, then earlier time
 */
export function layoutSpans(
	events: readonly ScheduleEvent[],
	days: readonly Date[],
): SpanSegment[] {
	const [firstDay] = days;
	if (!firstDay) return [];
	const base = dayNumber(firstDay);
	const bars = events
		.map((event) => {
			const { first, last } = eventDays(event);
			return { event, first: first - base, last: last - base };
		})
		.filter(({ first, last }) => last >= 0 && first < days.length)
		.sort(
			(a, b) =>
				Math.max(a.first, 0) - Math.max(b.first, 0) ||
				b.last - a.last ||
				Number(isAllDayEvent(b.event)) - Number(isAllDayEvent(a.event)) ||
				a.event.start.getTime() - b.event.start.getTime(),
		);

	const laneEnds: number[] = [];
	return bars.map(({ event, first, last }) => {
		const startIndex = Math.max(first, 0);
		const endIndex = Math.min(last, days.length - 1);
		const free = laneEnds.findIndex((end) => end < startIndex);
		const lane = free === -1 ? laneEnds.length : free;
		laneEnds[lane] = endIndex;
		return {
			event,
			startIndex,
			span: endIndex - startIndex + 1,
			lane,
			continuesBefore: first < 0,
			continuesAfter: last >= days.length,
		};
	});
}

/**
 * Start and end of a time slot, or null when the clock skips the slot because
 * daylight saving starts.
 * @param day - Any moment of the day
 * @param minute - Wall-clock minutes from midnight
 * @param length - Slot length in minutes
 * @returns The slot, or null when that wall-clock time does not exist
 */
export function slotRange(
	day: Date,
	minute: number,
	length: number,
): { start: Date; end: Date } | null {
	const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minute);
	if (minuteOfDay(start) !== minute || dayNumber(start) !== dayNumber(day)) return null;
	return { start, end: new Date(start.getTime() + length * 60_000) };
}
