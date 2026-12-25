// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { fitCount } from "../../src/components/overflow-list/overflow-list-fit.js";
import {
	DAY_MINUTES,
	dayNumber,
	layoutDay,
	layoutSpans,
	minuteOfDay,
	monthWeeks,
	type ScheduleEvent,
	slotRange,
	startOfDay,
	weekStart,
} from "../../src/components/schedule/schedule-layout.js";
import { hexToHslTriplet, hslToRgb, hslTripletToHex, rgbToHsl } from "../../src/lib/color.js";
import { formatNumber } from "../../src/primitives/number-formatter/number-formatter.js";
import { record } from "./record.js";
import { shipped } from "./shipped.js";

/*
 * Laws of the catalog's calculations, checked for every input there is, or
 * for every one up to the limit each test names. These run the shipped code,
 * rounding included.
 */

/** The first few inputs that broke a law. Collecting all of them could fill memory. */
class Faults {
	readonly #seen: string[] = [];
	/**
	 * Note an input when it breaks the law.
	 * @param holds - Whether the law held
	 * @param input - The input, in words
	 */
	check(holds: boolean, input: () => string): void {
		if (!holds && this.#seen.length < 5) this.#seen.push(input());
	}
	/** Fail the test if any input broke the law. */
	none(): void {
		expect(this.#seen).toEqual([]);
	}
}

/**
 * Every way to choose a number of things, in every order, with repeats.
 * @param things - What to choose from
 * @param count - How many
 * @returns Each choice. The array is reused, so read it before going on.
 */
function* choices<T>(things: readonly T[], count: number): Generator<readonly T[]> {
	const at = Array.from({ length: count }, () => 0);
	const [first] = things;
	if (first === undefined) return;
	const chosen: T[] = at.map(() => first);
	for (;;) {
		yield chosen;
		let i = count - 1;
		for (; i >= 0; i -= 1) {
			const next = (at[i] ?? 0) + 1;
			const wrapped = next === things.length ? 0 : next;
			at[i] = wrapped;
			chosen[i] = things[wrapped] ?? first;
			if (wrapped !== 0) break;
		}
		if (i < 0) return;
	}
}

describe("color", { timeout: 300_000 }, () => {
	it("every one of the 16.7 million colors survives the trip through HSL", () => {
		const faults = new Faults();
		for (let color = 0; color < 0x1000000; color += 1) {
			const [r, g, b] = [color >> 16, (color >> 8) & 255, color & 255];
			const { h, s, l } = rgbToHsl(r, g, b);
			faults.check(h >= 0 && h < 360 && s >= 0 && s <= 100.000001 && l >= 0 && l <= 100, () => `#${color.toString(16)} gives ${h} ${s} ${l}`);
			const back = hslToRgb(h, s, l);
			faults.check(back.r === r && back.g === g && back.b === b, () => `#${color.toString(16)} comes back as ${JSON.stringify(back)}`);
		}
		faults.none();
		record({ component: "color-picker", kind: "inputs", cases: 0x1000000, what: "every color through HSL and back" });
	});

	it("every color typed as hex comes back as the same hex", () => {
		const faults = new Faults();
		for (let color = 0; color < 0x1000000; color += 1) {
			const hex = `#${color.toString(16).padStart(6, "0")}`;
			const back = hslTripletToHex(hexToHslTriplet(hex) ?? "");
			faults.check(back === hex, () => `${hex} comes back as ${back}`);
		}
		faults.none();
		record({ component: "color-picker", kind: "inputs", cases: 0x1000000, what: "every color typed as hex" });
	});

	it("every whole hue, saturation and lightness gives a real color", () => {
		const faults = new Faults();
		for (let h = 0; h <= 360; h += 1) {
			for (let s = 0; s <= 100; s += 1) {
				for (let l = 0; l <= 100; l += 1) {
					const hex = hslTripletToHex(`${h} ${s}% ${l}%`);
					faults.check(/^#[0-9a-f]{6}$/.test(hex), () => `${h} ${s} ${l} gives ${hex}`);
				}
			}
		}
		faults.none();
		record({ component: "color-picker", kind: "inputs", cases: 361 * 101 * 101, what: "every whole hue, saturation and lightness" });
	});
});

describe("schedule", { timeout: 600_000 }, () => {
	const DAY = new Date(2026, 2, 11);
	const at = (minute: number, day = 11) => new Date(2026, 2, day, 0, minute);

	it("up to four events never cover each other, in every arrangement and order", () => {
		const faults = new Faults();
		let cases = 0;
		// Eight times are enough for four events to start and end in every possible order.
		const events: ScheduleEvent[] = [];
		for (let start = 0; start < 8; start += 1) {
			for (let end = start + 1; end <= 8; end += 1) events.push({ id: `${start}-${end}`, title: "", start: at(start * 60), end: at(end * 60) });
		}
		for (let count = 0; count <= 4; count += 1) {
			for (const chosen of choices(events, count)) {
				cases += 1;
				const placed = layoutDay(chosen, DAY);
				const what = () => `${chosen.map(({ id }) => id).join(" ")} → ${placed.map(({ event, column, columns }) => `${event.id}@${column}/${columns}`).join(" ")}`;
				faults.check(placed.length === count, what);
				for (const [i, one] of placed.entries()) {
					faults.check(one.column >= 0 && one.column < one.columns, what);
					// As wide as possible: no more columns than events that share a moment, or are linked by one.
					for (const other of placed.slice(i + 1)) {
						const overlap = one.startMinute < other.endMinute && other.startMinute < one.endMinute;
						if (overlap) faults.check(one.column !== other.column && one.columns === other.columns, what);
					}
				}
				const most = Math.max(0, ...placed.map(({ startMinute }) => placed.filter((other) => other.startMinute <= startMinute && startMinute < other.endMinute).length));
				faults.check(Math.max(0, ...placed.map(({ columns }) => columns)) === most, () => `${what()} uses more columns than it needs (${most})`);
			}
		}
		faults.none();
		record({ component: "schedule", kind: "inputs", cases, what: "up to four overlapping events" });
	});

	it("any two events stay readable, uncovered and inside the day, at every quarter hour", () => {
		const faults = new Faults();
		let cases = 0;
		const events: ScheduleEvent[] = [];
		// From the evening before to the morning after, and events of no length.
		for (let start = -6 * 60; start < DAY_MINUTES; start += 45) {
			for (const length of [0, 15, 45, 180, 1200, 1439]) events.push({ id: `${start}+${length}`, title: "", start: at(start), end: at(start + length) });
		}
		for (const chosen of choices(events, 2)) {
			cases += 1;
			const placed = layoutDay(chosen, DAY);
			const what = () => placed.map(({ event, startMinute, endMinute, column }) => `${event.id}: ${startMinute}-${endMinute}@${column}`).join(" ");
			for (const { startMinute, endMinute } of placed) faults.check(startMinute >= 0 && endMinute <= DAY_MINUTES && endMinute - startMinute >= 30, what);
			const [one, other] = placed;
			if (one && other && one.startMinute < other.endMinute && other.startMinute < one.endMinute) faults.check(one.column !== other.column, what);
		}
		faults.none();
		record({ component: "schedule", kind: "inputs", cases, what: "any two events at every quarter hour" });
	});

	it("up to three bars never cover each other in a week, in every arrangement and order", () => {
		const faults = new Faults();
		let cases = 0;
		const week = Array.from({ length: 7 }, (_, index) => new Date(2026, 2, 8 + index));
		const events: ScheduleEvent[] = [];
		for (let first = -1; first <= 7; first += 1) {
			for (let last = first; last <= 7; last += 1) events.push({ id: `${first}..${last}`, title: "", start: at(0, 8 + first), end: at(0, 9 + last), allDay: true });
		}
		for (let count = 0; count <= 3; count += 1) {
			for (const chosen of choices(events, count)) {
				cases += 1;
				const bars = layoutSpans(chosen, week);
				const what = () => `${chosen.map(({ id }) => id).join(" ")} → ${bars.map(({ event, startIndex, span, lane }) => `${event.id}: ${startIndex}+${span}@${lane}`).join(" ")}`;
				const days = Array.from({ length: 7 }, () => new Set<number>());
				for (const { startIndex, span, lane } of bars) {
					faults.check(startIndex >= 0 && span >= 1 && startIndex + span <= 7, what);
					for (let day = startIndex; day < startIndex + span; day += 1) {
						faults.check(!days[day]?.has(lane), what);
						days[day]?.add(lane);
					}
				}
				faults.check(Math.max(-1, ...bars.map(({ lane }) => lane)) + 1 === Math.max(...days.map(({ size }) => size)), () => `${what()} uses more rows than it needs`);
			}
		}
		faults.none();
		record({ component: "schedule", kind: "inputs", cases, what: "up to three bars in a week" });
	});

	describe("the calendar", () => {
		const zone = process.env.TZ;
		afterEach(() => {
			if (zone === undefined) delete process.env.TZ;
			else process.env.TZ = zone;
		});

		it("is right for every day of 2024 to 2027 in every time zone", () => {
			const faults = new Faults();
			let cases = 0;
			for (const name of Intl.supportedValuesOf("timeZone")) {
				process.env.TZ = name;
				let before = Number.NaN;
				for (let offset = 0; offset < 1461; offset += 1) {
					const day = new Date(2024, 0, 1 + offset);
					const what = () => `${name} ${day.toString()}`;
					cases += 1;
					const number = dayNumber(day);
					faults.check(Number.isNaN(before) || number === before + 1, what);
					before = number;
					faults.check(dayNumber(startOfDay(day)) === number && dayNumber(startOfDay(day, 1)) === number + 1 && dayNumber(startOfDay(day, -1)) === number - 1, what);
					for (let first = 0; first < 7; first += 1) {
						const start = weekStart(day, first);
						const back = number - dayNumber(start);
						faults.check(start.getDay() === first && back >= 0 && back < 7, what);
					}
					for (let minute = 0; minute < DAY_MINUTES; minute += 30) {
						const slot = slotRange(day, minute, 30);
						if (slot) faults.check(minuteOfDay(slot.start) === minute && dayNumber(slot.start) === number && slot.end.getTime() - slot.start.getTime() === 1_800_000, what);
						// The only slots left out are the ones the clock skips.
						else faults.check(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minute).getMinutes() + new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minute).getHours() * 60 !== minute, what);
					}
				}
			}
			faults.none();
			record({ component: "schedule", kind: "inputs", cases, what: "every day of 2024 to 2027 in every time zone" });
		});
	});

	it("a month shows each of its days once, for every month of 400 years", () => {
		const faults = new Faults();
		for (let month = 0; month < 4800; month += 1) {
			const first = new Date(2000, month, 1);
			for (let start = 0; start < 7; start += 1) {
				const weeks = monthWeeks(first, start);
				const days = weeks.flat();
				const inside = days.filter((day) => day.getMonth() === first.getMonth()).map((day) => day.getDate());
				const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
				const inOrder = inside.length === length && inside.every((date, index) => date === index + 1);
				const noSpare = weeks.every((week) => week.length === 7 && week.some((day) => day.getMonth() === first.getMonth()));
				faults.check(inOrder && noSpare && days[0]?.getDay() === start, () => `${first.toDateString()} from day ${start}`);
			}
		}
		faults.none();
		record({ component: "schedule", kind: "inputs", cases: 4800 * 7, what: "every month of 400 years" });
	});
});

describe("overflow list", () => {
	it("shows as many items as fit, for every list of up to five small items", { timeout: 300_000 }, () => {
		const faults = new Faults();
		let cases = 0;
		for (let count = 0; count <= 5; count += 1) {
			for (const widths of choices([0, 1, 2, 3, 5], count)) {
				for (let room = 0; room <= 24; room += 1) {
					for (const gap of [0, 1, 2]) {
						for (const button of [0, 1, 3]) {
							cases += 1;
							const used = (shown: number) => widths.slice(0, shown).reduce((sum, width) => sum + width, 0) + Math.max(0, shown - 1) * gap;
							const fits = (shown: number) => (shown === count ? used(shown) <= room : shown === 0 || used(shown) + gap + button <= room);
							let best = count;
							while (best > 0 && !fits(best)) best -= 1;
							faults.check(fitCount(widths, room, gap, button) === best, () => `${widths.join()} in ${room}, gap ${gap}, button ${button}: ${fitCount(widths, room, gap, button)}, not ${best}`);
						}
					}
				}
			}
		}
		faults.none();
		record({ component: "overflow-list", kind: "inputs", cases, what: "every list of up to five small items" });
	});
});

/** The number a label starts with, and its unit. */
const LABEL = /([\d.,]+)\s*(\D+)$/;

describe("labels", { timeout: 300_000 }, () => {
	/**
	 * Check a label for every whole number up to a limit.
	 * @param item - The component
	 * @param label - Writes the label
	 * @param limits - The largest number that may stand before each unit, and what the unit is worth
	 * @param upTo - Largest input
	 * @param what - The range, in words
	 */
	const readsRight = (item: string, label: (value: number) => unknown, limits: Readonly<Record<string, { most: number; worth: number }>>, upTo: number, what: string) => {
		const faults = new Faults();
		const spelled = new Map<number, string>();
		let before = -1;
		for (let value = 0; value <= upTo; value += 1) {
			const text = String(label(value));
			const [, digits = "", unit = ""] = LABEL.exec(text) ?? [];
			const limit = limits[unit.trim()];
			const shown = Number(digits.replaceAll(",", ""));
			faults.check(limit !== undefined && shown <= limit.most, () => `${value} reads "${text}"`);
			const worth = shown * (limit?.worth ?? 0);
			faults.check(worth >= before, () => `${value} reads "${text}", less than the one before`);
			before = worth;
			const known = spelled.get(worth);
			faults.check(known === undefined || known === text, () => `${value} reads "${text}", also written "${known}"`);
			if (known === undefined && spelled.size < 100_000) spelled.set(worth, text);
		}
		faults.none();
		record({ component: item, kind: "inputs", cases: upTo + 1, what });
	};
	const SECONDS = { ms: { most: 999, worth: 1 }, s: { most: Number.POSITIVE_INFINITY, worth: 1000 } };

	it("attachment: every size up to 3 MB", () => {
		const KB = 1024;
		readsRight("attachment", shipped("ai/attachment/attachment.tsx", "formatSize"), { B: { most: 1023, worth: 1 }, KB: { most: 1023.9, worth: KB }, MB: { most: 1023.9, worth: KB * KB } }, 3 * KB * KB, "every size up to 3 MB");
	});

	it("number-formatter: every size up to 3 MB", () => {
		const names = { byte: { most: 999, worth: 1 }, bytes: { most: 999, worth: 1 }, kB: { most: 999.9, worth: 1000 }, MB: { most: 999.9, worth: 1_000_000 } };
		readsRight("number-formatter", (value) => formatNumber(value, { format: "bytes", locale: "en-US" }), names, 3_000_000, "every size up to 3 MB");
	});

	it("reasoning and task: every length up to 5 minutes", () => {
		readsRight("reasoning", shipped("ai/reasoning/reasoning.tsx", "formatThoughtFor"), SECONDS, 300_000, "every length up to 5 minutes");
		readsRight("task", shipped("ai/task/task.tsx", "formatDuration"), SECONDS, 300_000, "every length up to 5 minutes");
	});

	it("audio-player and trace: every second of a day, and every millisecond of 10 minutes", () => {
		const faults = new Faults();
		const time = shipped("ai/audio-player/audio-player.tsx", "formatTime");
		for (let second = 0; second < 86_400; second += 1) {
			const [, m = "", s = ""] = /^(\d+):(\d\d)$/.exec(String(time(second))) ?? [];
			faults.check(m !== "" && Number(s) < 60 && Number(m) * 60 + Number(s) === second, () => `${second} reads "${String(time(second))}"`);
		}
		faults.none();
		record({ component: "audio-player", kind: "inputs", cases: 86_400, what: "every second of a day" });
		const span = shipped("ai/trace/trace.tsx", "formatMs");
		for (let ms = 0; ms <= 600_000; ms += 1) {
			const text = String(span(ms));
			const minutes = /^(\d+)m (\d\d)s$/.exec(text);
			const seconds = /^(\d+\.\d)s$/.exec(text);
			const worth = minutes ? Number(minutes[1]) * 60_000 + Number(minutes[2]) * 1000 : seconds ? Number(seconds[1]) * 1000 : Number.parseInt(text, 10);
			const near = minutes ? 500 : seconds ? 50.001 : 0;
			const tidy = minutes ? Number(minutes[2]) < 60 : seconds ? Number(seconds[1]) < 60 : ms < 1000;
			faults.check(tidy && Math.abs(worth - ms) <= near, () => `${ms} reads "${text}"`);
		}
		faults.none();
		record({ component: "trace", kind: "inputs", cases: 600_001, what: "every millisecond of 10 minutes" });
	});

	it("funnel and context: every ten-thousandth from 0 to 1", () => {
		const funnel = shipped("artifacts/funnel/funnel.tsx", "formatPct");
		readsRight("funnel", (value) => funnel(value / 10_000), { "%": { most: 100, worth: 1 } }, 10_000, "every ten-thousandth from 0 to 1");
		const context = shipped("ai/context/context.tsx", "formatPercent");
		readsRight("context", (value) => String(context(value / 10_000)).replace("<1%", "0.5%"), { "%": { most: 100, worth: 1 } }, 10_000, "every ten-thousandth from 0 to 1");
	});
});

describe("typed text", { timeout: 300_000 }, () => {
	it("mask-input: any typed text of up to five characters fits the mask, and fitting it again changes nothing", () => {
		const faults = new Faults();
		let cases = 0;
		const parseMask = shipped("primitives/mask-input/mask-input.tsx", "parseMask");
		const fitMask = shipped("primitives/mask-input/mask-input.tsx", "fitMask");
		const fitValue = shipped("primitives/mask-input/mask-input.tsx", "fitValue");
		const read = (value: unknown): { formatted: string; raw: string } => {
			if (typeof value === "object" && value !== null && "formatted" in value && "raw" in value) return { formatted: String(value.formatted), raw: String(value.raw) };
			throw new Error("Not a fitted value");
		};
		for (const mask of ["99/99", "(999) 9", "+1 99", "a-9*", "\\99-9"]) {
			const positions = parseMask(mask);
			for (let count = 0; count <= 5; count += 1) {
				for (const typed of choices(["0", "1", "9", "a", "/", "-", " ", "("], count)) {
					cases += 1;
					const once = read(fitValue(positions, typed.join("")));
					const again = read(fitValue(positions, once.formatted));
					const raw = read(fitValue(positions, once.raw));
					const what = () => `${mask} with "${typed.join("")}": "${once.formatted}", then "${again.formatted}", from raw "${raw.formatted}"`;
					faults.check(raw.formatted === once.formatted, what);
					// Where a literal is itself a digit, "90" can be the shown text or two typed characters. Typed wins, as documented.
					const twoWays = read(fitMask(positions, once.formatted)).raw === once.formatted;
					faults.check(twoWays || again.formatted === once.formatted, what);
				}
			}
		}
		faults.none();
		record({ component: "mask-input", kind: "inputs", cases, what: "any typed text of up to five characters" });
	});
});
