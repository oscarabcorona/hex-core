import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type ScheduleEvent,
	addDays,
	dayNumber,
	isAllDayEvent,
	layoutDay,
	layoutSpans,
	monthWeeks,
	slotRange,
	weekDays,
} from "./schedule-layout.js";

const event = (id: string, start: Date, end: Date, extra?: Partial<ScheduleEvent>) =>
	({ id, title: id, start, end, ...extra }) satisfies ScheduleEvent;

// An event on 24 December 2026, given in hours.
const at = (id: string, from: number, to: number) =>
	event(id, new Date(2026, 11, 24, 0, from * 60), new Date(2026, 11, 24, 0, to * 60));

const DAY = new Date(2026, 11, 24);
const place = (events: ScheduleEvent[], day = DAY) =>
	Object.fromEntries(
		layoutDay(events, day).map((segment) => [
			segment.event.id,
			`${segment.column}/${segment.columns}`,
		]),
	);

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("layoutDay", () => {
	it("gives a lone event the full width at its wall-clock minutes", () => {
		expect(layoutDay([at("a", 9, 10.5)], DAY)).toEqual([
			expect.objectContaining({ startMinute: 540, endMinute: 630, column: 0, columns: 1 }),
		]);
	});

	it("puts overlapping events side by side", () => {
		expect(place([at("a", 9, 11), at("b", 10, 12)])).toEqual({ a: "0/2", b: "1/2" });
	});

	it("does not treat back-to-back events as overlapping", () => {
		expect(place([at("a", 9, 10), at("b", 10, 11)])).toEqual({ a: "0/1", b: "0/1" });
	});

	it("reuses a freed column within a chain of overlaps", () => {
		expect(place([at("long", 9, 13), at("b", 9, 10), at("c", 10, 11)])).toEqual({
			long: "0/2",
			b: "1/2",
			c: "1/2",
		});
	});

	it("does not narrow events outside the cluster", () => {
		expect(place([at("a", 9, 10), at("b", 9, 10), at("c", 14, 15)])).toEqual({
			a: "0/2",
			b: "1/2",
			c: "0/1",
		});
	});

	it("does not depend on input order", () => {
		const events = [at("a", 9, 12), at("b", 10, 11), at("c", 11, 12)];
		expect(place([...events].reverse())).toEqual(place(events));
	});

	it("draws very short events at the minimum size and keeps neighbours apart", () => {
		const events = [at("a", 9, 9.1), at("b", 9.2, 10)];
		expect(layoutDay(events, DAY)[0]).toMatchObject({ startMinute: 540, endMinute: 570 });
		expect(place(events)).toEqual({ a: "0/2", b: "1/2" });
	});

	it("keeps an event that starts just before midnight inside the day", () => {
		const late = event("late", new Date(2026, 11, 24, 23, 50), new Date(2026, 11, 24, 23, 55));
		expect(layoutDay([late], DAY)[0]).toMatchObject({ startMinute: 1410, endMinute: 1440 });
	});

	it("splits an overnight event over both days", () => {
		const night = event("night", new Date(2026, 11, 24, 22), new Date(2026, 11, 25, 6));
		expect(layoutDay([night], DAY)[0]).toMatchObject({ startMinute: 1320, endMinute: 1440 });
		expect(layoutDay([night], addDays(DAY, 1))[0]).toMatchObject({
			startMinute: 0,
			endMinute: 360,
		});
		expect(layoutDay([night], addDays(DAY, 2))).toEqual([]);
	});

	it("does not carry an event that ends at midnight into the next day", () => {
		const evening = event("evening", new Date(2026, 11, 24, 20), new Date(2026, 11, 25));
		expect(layoutDay([evening], DAY)[0]).toMatchObject({ endMinute: 1440 });
		expect(layoutDay([evening], addDays(DAY, 1))).toEqual([]);
	});

	it("leaves all-day and day-long events to the all-day row", () => {
		const flagged = event("flagged", DAY, DAY, { allDay: true });
		const long = event("long", new Date(2026, 11, 24, 9), new Date(2026, 11, 25, 9));
		expect(layoutDay([flagged, long], DAY)).toEqual([]);
		expect([flagged, long].every(isAllDayEvent)).toBe(true);
	});
});

describe("layoutSpans", () => {
	const week = weekDays(DAY, 0);

	it("spans the covered days and stacks overlapping bars in lanes", () => {
		const trip = event("trip", new Date(2026, 11, 21), new Date(2026, 11, 24), { allDay: true });
		const fair = event("fair", new Date(2026, 11, 23), new Date(2026, 11, 25), { allDay: true });
		const rest = event("rest", new Date(2026, 11, 24), new Date(2026, 11, 25), { allDay: true });
		const bars = layoutSpans([rest, fair, trip], week);
		expect(bars.map((bar) => [bar.event.id, bar.startIndex, bar.span, bar.lane])).toEqual([
			["trip", 1, 3, 0],
			["fair", 3, 2, 1],
			["rest", 4, 1, 0],
		]);
	});

	it("clips a bar to the run and reports both cut ends", () => {
		const month = event("month", new Date(2026, 11, 1), new Date(2027, 0, 1), { allDay: true });
		expect(layoutSpans([month], week)).toEqual([
			expect.objectContaining({
				startIndex: 0,
				span: 7,
				continuesBefore: true,
				continuesAfter: true,
			}),
		]);
	});

	it("shows an all-day event without a length for one day and skips other weeks", () => {
		const day = event("day", DAY, DAY, { allDay: true });
		expect(layoutSpans([day], week)).toEqual([
			expect.objectContaining({ startIndex: 4, span: 1, continuesAfter: false }),
		]);
		expect(layoutSpans([day], weekDays(addDays(DAY, 7), 0))).toEqual([]);
	});
});

describe("weeks", () => {
	it("starts the week on the requested day", () => {
		expect(weekDays(DAY, 0)[0]).toEqual(new Date(2026, 11, 20));
		expect(weekDays(DAY, 1)[0]).toEqual(new Date(2026, 11, 21));
		expect(weekDays(new Date(2026, 11, 20), 1)[0]).toEqual(new Date(2026, 11, 14));
	});

	it("covers the month with four to six full weeks", () => {
		expect(monthWeeks(new Date(2026, 1, 10), 0)).toHaveLength(4);
		expect(monthWeeks(DAY, 0)).toHaveLength(5);
		expect(monthWeeks(new Date(2026, 7, 10), 0)).toHaveLength(6);
	});
});

// Zones are pinned, so these run the same on a machine without clock changes.
describe("daylight-saving days in New York", () => {
	const springDay = () => new Date(2026, 2, 8);
	const autumnDay = () => new Date(2026, 10, 1);
	const hoursIn = (day: Date) => (addDays(day, 1).getTime() - day.getTime()) / 3_600_000;
	const useNewYork = () => {
		vi.stubEnv("TZ", "America/New_York");
		// Guards the tests below: without a real clock change they would prove nothing.
		expect([hoursIn(springDay()), hoursIn(autumnDay())]).toEqual([23, 25]);
	};

	it("numbers days one apart over both changes", () => {
		useNewYork();
		for (const day of [springDay(), autumnDay()]) {
			expect(dayNumber(addDays(day, 1)) - dayNumber(day)).toBe(1);
			expect(weekDays(day, 1).every((d) => d.getHours() === 0)).toBe(true);
		}
	});

	it("keeps wall-clock positions on both days", () => {
		useNewYork();
		for (const day of [springDay(), autumnDay()]) {
			const [y, m, d] = [day.getFullYear(), day.getMonth(), day.getDate()];
			const noon = event("noon", new Date(y, m, d, 12), new Date(y, m, d, 13));
			expect(layoutDay([noon], day)[0]).toMatchObject({ startMinute: 720, endMinute: 780 });
		}
	});

	it("keeps a midnight-to-midnight event a full day on the 23-hour day", () => {
		useNewYork();
		expect(isAllDayEvent(event("day", springDay(), addDays(springDay(), 1)))).toBe(true);
	});

	it("keeps 24 real hours inside the 25-hour day in the time grid", () => {
		useNewYork();
		const start = autumnDay();
		const long = event("long", start, new Date(start.getTime() + 24 * 3_600_000));
		expect(isAllDayEvent(long)).toBe(false);
		expect(layoutDay([long], start)[0]).toMatchObject({ startMinute: 0, endMinute: 1380 });
	});

	it("gives an event that ends in the repeated hour a visible height", () => {
		useNewYork();
		// 1:30 daylight time to 1:15 standard time, 45 real minutes.
		const start = new Date(2026, 10, 1, 1, 30);
		const wrapped = event("wrapped", start, new Date(start.getTime() + 45 * 60_000));
		expect(wrapped.end.getMinutes()).toBe(15);
		expect(layoutDay([wrapped], autumnDay())[0]).toMatchObject({
			startMinute: 90,
			endMinute: 120,
		});
	});

	it("has no slot in the skipped hour and real slots around it", () => {
		useNewYork();
		expect(slotRange(springDay(), 120, 30)).toBeNull();
		expect(slotRange(springDay(), 150, 30)).toBeNull();
		const before = slotRange(springDay(), 90, 30);
		const after = slotRange(springDay(), 180, 30);
		expect(before?.end).toEqual(after?.start);
	});
});

describe("weeks after a midnight clock change", () => {
	it.each([
		["America/Santiago", new Date(2026, 8, 1)],
		["Africa/Cairo", new Date(2026, 4, 1)],
	])("start every day at its first moment in %s", (zone, date) => {
		vi.stubEnv("TZ", zone);
		for (const day of monthWeeks(date, 0).flat()) {
			expect(day).toEqual(new Date(day.getFullYear(), day.getMonth(), day.getDate()));
		}
	});
});
