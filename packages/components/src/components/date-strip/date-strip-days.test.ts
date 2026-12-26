import { afterEach, describe, expect, it, vi } from "vitest";
import { dayAt, indexOfDay, localeWeekStart, weekStartIndex } from "./date-strip-days.js";

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

const RealLocale = Intl.Locale;
const ymd = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");

describe("days of the strip", () => {
	it.each([
		["America/New_York", 23, 25],
		["Pacific/Auckland", 23, 25],
		["UTC", 24, 24],
		// Midnight itself is skipped here.
		["Africa/Cairo", 23, 25],
	])("holds every day of a year once in %s", (zone, shortest, longest) => {
		vi.stubEnv("TZ", zone);
		const from = new Date(2026, 0, 1);
		const lengths: number[] = [];
		for (let index = 0; index < 365; index++) {
			const day = dayAt(from, index);
			const utc = new Date(Date.UTC(2026, 0, 1 + index));
			expect(ymd(day)).toBe([utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate()].join("-"));
			expect(day).toEqual(new Date(2026, 0, 1 + index));
			expect(indexOfDay(from, new Date(2026, 0, 1 + index, 23, 59))).toBe(index);
			lengths.push((dayAt(from, index + 1).getTime() - day.getTime()) / 3_600_000);
		}
		// Guards the test: without real clock changes it would prove nothing.
		expect([Math.min(...lengths), Math.max(...lengths)]).toEqual([shortest, longest]);
	});

	it("finds where a week begins", () => {
		// A Thursday.
		const from = new Date(2026, 11, 24);
		expect(weekStartIndex(from, 0, 0)).toBe(-4);
		expect(weekStartIndex(from, 3, 0)).toBe(3);
		expect(weekStartIndex(from, 3, 1)).toBe(-3);
		expect(weekStartIndex(from, 4, 1)).toBe(4);
	});
});

describe("localeWeekStart", () => {
	const LOCALES: [string, number][] = [
		["en-US", 0],
		["en", 0],
		["pt-BR", 0],
		["de-DE", 1],
		["en-GB", 1],
		["ar-EG", 6],
	];

	it.each(LOCALES)("reads %s from the browser", (locale, day) => {
		expect(localeWeekStart(locale)).toBe(day);
	});

	it.each(LOCALES)("knows %s without the browser's week data", (locale, day) => {
		vi.stubGlobal("Intl", {
			Locale: class {
				readonly region: string | undefined;
				constructor(tag: string) {
					this.region = new RealLocale(tag).maximize().region;
				}
				readonly maximize = () => this;
			},
		});
		expect(localeWeekStart(locale)).toBe(day);
	});
});
