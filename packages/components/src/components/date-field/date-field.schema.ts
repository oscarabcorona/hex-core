import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const dateFieldSchema: ComponentSchemaDefinition = {
	name: "date-field",
	displayName: "Date Field",
	description:
		"Typed date entry split into month, day and year segments in the locale's order. Each segment is a spinbutton: digits type and advance, arrows step.",
	category: "component",
	subcategory: "input",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description:
				"Controlled date. Pass `null` for an empty field; leave undefined for uncontrolled use. Type: Date | null.",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description:
				"Starting date when uncontrolled. A form reset returns to it. Type: Date | null.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with a complete date inside `min` / `max`, or with `null` as soon as the field stops holding one. Dates are local midnight. Signature: (value: Date | null) => void.",
		},
		{
			name: "min",
			type: "object",
			required: false,
			description: "Earliest allowed day. The time of day is ignored.",
		},
		{
			name: "max",
			type: "object",
			required: false,
			description: "Latest allowed day. The time of day is ignored.",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale that decides segment order, separators and segment names.",
		},
		{
			name: "placeholders",
			type: "object",
			required: false,
			description:
				"Placeholder text per segment. Translate these together with `locale`. Type: Partial<Record<DateFieldSegment, string>>.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			description: "Disable every segment and leave the field out of form submission.",
		},
		{
			name: "readOnly",
			type: "boolean",
			required: false,
			description: "Show the date without letting the user change it.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			description: "Block form submission while the field is empty.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Submits the date as `YYYY-MM-DD`.",
		},
		{
			name: "form",
			type: "string",
			required: false,
			description: "Id of the form that owns the field, when it is rendered outside that form.",
		},
		{
			name: "validationMessage",
			type: "string",
			required: false,
			default: "Enter a complete date in the allowed range.",
			description:
				"Browser validation message for an incomplete, impossible or out-of-range date.",
		},
		{
			name: "id",
			type: "string",
			required: false,
			description: "Id of the first segment, so a `<label htmlFor>` click focuses it.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the field frame.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the field frame. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name of the whole field.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a visible label that names the whole field.",
		},
		{
			name: "aria-describedby",
			type: "string",
			required: false,
			description: "Id of hint or error text.",
		},
		{
			name: "aria-invalid",
			type: "boolean",
			required: false,
			description: "Mark the field invalid from outside, such as a server error.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "input", "foreground", "muted-foreground", "accent", "accent-foreground", "primary", "primary-foreground", "destructive", "ring"],
	examples: [
		{
			title: "Birth date",
			description: "Fast typing for a date the user already knows, with a visible label and form name",
			code: "<div className=\"grid justify-items-start gap-1.5\">\n  <span id=\"birth-date\" className=\"text-sm font-medium\">Birth date</span>\n  <DateField aria-labelledby=\"birth-date\" name=\"birthDate\" defaultValue={new Date(1990, 4, 17)} max={new Date(2026, 11, 31)} />\n</div>",
			composition: ["form", "field"],
		},
		{
			title: "Day-first locale",
			description: "The locale decides order and separators; placeholders are translated by you",
			code: "<DateField\n  aria-label=\"Fecha de entrega\"\n  locale=\"es-ES\"\n  placeholders={{ day: \"dd\", month: \"mm\", year: \"aaaa\" }}\n/>",
			composition: ["form", "i18n"],
		},
		{
			title: "Controlled with an error",
			description: "null means the field does not hold a valid date in range yet",
			code: "import { useState } from \"react\";\nimport { DateField } from \"@/components/ui/date-field\";\n\nexport function DueDate() {\n  const [due, setDue] = useState<Date | null>(null);\n  return (\n    <>\n      <span id=\"due\">Due date</span>\n      <DateField aria-labelledby=\"due\" aria-describedby=\"due-hint\" value={due} onValueChange={setDue} min={new Date(2026, 0, 1)} required />\n      <p id=\"due-hint\">{due ? due.toDateString() : \"Enter a date from 2026 on.\"}</p>\n    </>\n  );\n}",
			composition: ["form", "field", "validation"],
		},
	],
	ai: {
		whenToUse:
			"Use when people know the date and typing beats browsing: birth dates, expiry dates, invoice dates, data entry. Works with the keyboard alone and shows a number pad on phones.",
		whenNotToUse:
			"Don't use when the weekday or nearby days matter (use DatePicker). Don't use for a start and end (use DateRangePicker), a date with a time (use DateTimePicker) or a whole month (use MonthPicker).",
		commonMistakes: [
			"Reading onValueChange(null) as cleared by the user. It means the field is empty, incomplete or out of range",
			"Passing a string to value. Build a local date with new Date(year, monthIndex, day); new Date('2026-12-24') is UTC and can show the day before",
			"Leaving out aria-label and aria-labelledby, so the segments read as month, day and year with no field name",
			"Setting locale without placeholders, which leaves English mm, dd and yyyy",
		],
		antiPatterns: [
			{
				mistake: "DateField with the day ignored to ask for a month",
				insteadUse: "month-picker",
				why: "People must type a day that means nothing, and the form has to throw it away.",
			},
			{
				mistake: "DateField for choosing an appointment day among nearby dates",
				insteadUse: "date-picker",
				why: "People need to see weekdays and neighbouring days, which only a calendar shows.",
			},
			{
				mistake: "Two DateFields for a range without checking the order",
				insteadUse: "date-range-picker",
				why: "The range picker always returns ordered ends and shows the span.",
			},
		],
		relatedComponents: ["date-picker", "date-time-picker", "date-range-picker", "month-picker", "input", "form"],
		accessibilityNotes:
			"A role=group holds three role=spinbutton inputs named by the locale (month, day, year) with aria-valuenow, min and max. Up and Down step by 1, Page Up and Page Down by more, Home and End go to the limits, Left and Right move between segments, a two-digit year is completed on leaving it (up to 20 years ahead, otherwise in the past, and inside min and max), Backspace on an empty segment goes back. Pasting a whole date, year first or in the locale order, fills every segment. Name the group with aria-labelledby or aria-label; a label with htmlFor equal to id also focuses the first segment.",
	},
	tags: ["date", "input", "form", "segmented", "spinbutton", "locale", "birthday", "keyboard"],
};
