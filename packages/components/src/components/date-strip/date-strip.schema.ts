import type { ComponentSchemaInput } from "@hex-core/registry";

/** Machine-readable spec for DateStrip. */
export const dateStripSchema: ComponentSchemaInput = {
	name: "date-strip",
	displayName: "DateStrip",
	description: "Days in one row to choose one from, a week in view at a time. Marks closed days with a reason, shows a dot or a count per day, and moves by swipe, arrow buttons or keys. Names and week start follow the locale.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description: "Controlled day as a Date, or null for none. The time of day is ignored",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description: "Starting day when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the first moment of the chosen day in local time: (day: Date) => void",
		},
		{
			name: "from",
			type: "object",
			required: false,
			description: "First day of the strip. Today when omitted",
		},
		{
			name: "days",
			type: "number",
			required: false,
			description: "Number of days. Without it the strip goes on week after week",
		},
		{
			name: "closed",
			type: "function",
			required: false,
			description: "Whether a day cannot be chosen, with an optional reason: (day: Date) => boolean | string",
		},
		{
			name: "mark",
			type: "function",
			required: false,
			description: "Dot, or count, under a day: (day: Date) => { label: string; count?: number } | null | undefined",
		},
		{
			name: "onVisibleChange",
			type: "function",
			required: false,
			description: "Called with the first and last day in view, also for the first view: (first: Date, last: Date) => void",
		},
		{
			name: "now",
			type: "object",
			required: false,
			description: "Fixed current time for the today marker. The live clock when omitted",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale for names, numbers and the first day of the week",
		},
		{
			name: "weekStartsOn",
			type: "number",
			required: false,
			description: "First day of the week, 0 for Sunday to 6 for Saturday. Follows the locale when omitted",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Translations: { previousWeek, nextWeek, closed }",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name of the strip",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a heading that names the strip",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional class names on the frame",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the frame. Needs React 19.",
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-slot", "class-variance-authority", "clsx", "date-fns", "tailwind-merge"],
		internal: ["primitives/button/button", "primitives/skeleton/skeleton", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "primary", "primary-foreground", "accent", "accent-foreground", "muted", "muted-foreground", "input", "ring"],
	examples: [
		{
			title: "Two weeks with closed days",
			description: "Sundays are closed and say so",
			code: "<DateStrip\n  aria-label=\"Day\"\n  from={new Date(2026, 11, 21)}\n  days={14}\n  defaultValue={new Date(2026, 11, 22)}\n  closed={(day) => day.getDay() === 0 && \"Closed on Sundays\"}\n/>",
			composition: ["form", "booking", "calendar"],
		},
		{
			title: "Endless, with a count per day",
			description: "Counts are loaded for the days in view",
			code: "import { useState } from \"react\";\nimport { DateStrip } from \"@/components/ui/date-strip\";\n\nexport function DayFilter({ counts, onLoad }: { counts: Map<string, number>; onLoad: (first: Date, last: Date) => void }) {\n  const [day, setDay] = useState<Date | null>(null);\n  return (\n    <DateStrip\n      aria-label=\"Day\"\n      value={day}\n      onValueChange={setDay}\n      onVisibleChange={onLoad}\n      mark={(date) => {\n        const count = counts.get(date.toDateString());\n        return count ? { count, label: `${count} entries` } : null;\n      }}\n    />\n  );\n}",
			composition: ["filter", "dashboard"],
		},
	],
	ai: {
		whenToUse:
			"Use to choose a day that is likely in the next days or weeks: bookings, deliveries, a daily log or plan. Pair it with SlotPicker to choose a time.",
		whenNotToUse:
			"Don't use for a day that can be months away or for a birth date (use DatePicker or DateField). Don't use for a range (use DateRangePicker) or to show events (use Schedule).",
		commonMistakes: [
			"Reading the chosen day with toISOString(): it is local midnight, which can be the day before in UTC. Use getFullYear, getMonth and getDate",
			"Building a day with new Date(\"2026-12-24\"), which is midnight in UTC and can be the day before on screen. Use new Date(2026, 11, 24)",
			"Leaving out from when past days must be reachable: the strip starts today and does not go further back",
			"Returning only true from closed when there is a reason to give. A text is shown on a tap and read by a screen reader",
			"Setting value to a day that is outside from and days. It is not shown",
		],
		antiPatterns: [
			{
				mistake: "DateStrip for a date of birth",
				insteadUse: "date-field",
				why: "Reaching a year far away takes hundreds of swipes. Typing takes a second.",
			},
			{
				mistake: "DateStrip to choose a start and an end",
				insteadUse: "date-range-picker",
				why: "The strip holds one day.",
			},
		],
		relatedComponents: ["slot-picker", "date-picker", "calendar", "schedule", "date-field"],
		accessibilityNotes:
			"A grid of one row with one tab stop. The left and right arrow keys move by day, Page Up and Page Down by week, Home and End to the ends of the week, and Enter or Space chooses. Each day is a button named with its full date, its mark, and the reason when it is closed. Closed days stay reachable, so the reason can be read. Today is announced as the current date and is underlined; a closed day is struck through, so neither depends on color. The week buttons announce the new week. Moves are instant under reduced motion.",
	},
	tags: ["date", "day", "week", "strip", "calendar", "booking", "picker"],
};
