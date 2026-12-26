/**
 * Day math for the DateStrip component. Pure functions with no React and no DOM.
 *
 * A day is a position counted from the first day of the strip. Dates are built
 * from calendar fields, never by adding 24 hours, so a clock change cannot
 * repeat or skip a day.
 */

import { addDays, differenceInCalendarDays, startOfDay } from "date-fns";

/** Days in one view of the strip. */
export const WEEK = 7;

/** Regions whose week starts on Sunday, for browsers without week data (Unicode CLDR). */
const SUNDAY_REGIONS =
	"AG AS BD BR BS BT BU BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY RH SA SG SV TH TT TW UM US VE VI WS YD YE ZA ZW".split(
		" ",
	);

/** Regions whose week starts on Saturday. */
const SATURDAY_REGIONS = "AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" ");

/**
 * Week data of a locale. A method in new engines, a getter in older ones, and
 * missing in Firefox and in the TypeScript library.
 * @param locale - The parsed locale
 * @returns Whatever the engine gives
 */
function readWeekInfo(locale: Intl.Locale): unknown {
	if ("getWeekInfo" in locale && typeof locale.getWeekInfo === "function") return locale.getWeekInfo();
	return "weekInfo" in locale ? locale.weekInfo : undefined;
}

/**
 * First day of the week where a locale is used.
 * @param locale - BCP 47 locale
 * @returns 0 for Sunday to 6 for Saturday
 */
export function localeWeekStart(locale: string): number {
	const parsed = new Intl.Locale(locale);
	const info = readWeekInfo(parsed);
	if (typeof info === "object" && info !== null && "firstDay" in info && typeof info.firstDay === "number") {
		return info.firstDay % WEEK;
	}
	const region = parsed.maximize().region ?? "";
	if (SUNDAY_REGIONS.includes(region)) return 0;
	return SATURDAY_REGIONS.includes(region) ? 6 : 1;
}

/**
 * The day at a position.
 * @param from - First day of the strip
 * @param index - Days after it
 * @returns The first moment of that local day
 */
export function dayAt(from: Date, index: number): Date {
	// Again after moving: where the clock skips midnight, a day starts at 1:00.
	return startOfDay(addDays(from, index));
}

/**
 * Position of a day.
 * @param from - First day of the strip
 * @param day - Any moment of the day
 * @returns Days after `from`; negative before it
 */
export function indexOfDay(from: Date, day: Date): number {
	return differenceInCalendarDays(day, from);
}

/**
 * Position where the week of a day begins. Negative when that is before the strip.
 * @param from - First day of the strip
 * @param index - Position of the day
 * @param weekStartsOn - First day, 0 for Sunday to 6 for Saturday
 * @returns The position
 */
export function weekStartIndex(from: Date, index: number, weekStartsOn: number): number {
	const weekday = (((from.getDay() + index) % WEEK) + WEEK) % WEEK;
	return index - ((weekday - weekStartsOn + WEEK) % WEEK);
}
