import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const dateRangePickerSchema: ComponentSchemaDefinition = {
	name: "date-range-picker",
	displayName: "Date Range Picker",
	description:
		"Start and end date picker in one popover, with two months on wide screens, one on narrow ones, optional presets, limits and a clear button.",
	category: "component",
	subcategory: "input",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description:
				"Controlled range. Pass `null` for none; leave undefined for uncontrolled use. Type: DateRangeValue | null.",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description:
				"Starting range when uncontrolled. A form reset returns to it. Type: DateRangeValue | null.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with a finished range, or `null` when cleared. Never called with half a range. Signature: (value: DateRangeValue | null) => void.",
		},
		{
			name: "presets",
			type: "object",
			required: false,
			description: "One-click ranges listed beside the calendar. Type: DateRangePreset[].",
		},
		{
			name: "min",
			type: "object",
			required: false,
			description: "Earliest selectable day.",
		},
		{
			name: "max",
			type: "object",
			required: false,
			description: "Latest selectable day.",
		},
		{
			name: "placeholder",
			type: "string",
			required: false,
			default: "Pick a date range",
			description: "Trigger text when there is no range.",
		},
		{
			name: "clearLabel",
			type: "string",
			required: false,
			default: "Clear",
			description: "Text of the button that empties the range.",
		},
		{
			name: "previousLabel",
			type: "string",
			required: false,
			default: "Previous month",
			description: "Name of the button that goes one month back",
		},
		{
			name: "nextLabel",
			type: "string",
			required: false,
			default: "Next month",
			description: "Name of the button that goes one month forward",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale for the trigger, month names and weekday names.",
		},
		{
			name: "weekStartsOn",
			type: "number",
			required: false,
			description:
				"First column of the calendar, 0 for Sunday to 6 for Saturday. One of 0, 1, 2, 3, 4, 5, 6.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			description: "Disable the trigger and leave the range out of form submission.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			description: "Block form submission without a range, and hide the clear button.",
		},
		{
			name: "startName",
			type: "string",
			required: false,
			description: "Form field name of the first day, submitted as `YYYY-MM-DD`.",
		},
		{
			name: "endName",
			type: "string",
			required: false,
			description: "Form field name of the last day, submitted as `YYYY-MM-DD`.",
		},
		{
			name: "id",
			type: "string",
			required: false,
			description: "Id of the trigger button.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the trigger.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the trigger button. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Name of the control. The chosen range is added to it for screen readers.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a visible label. The chosen range is added to it for screen readers.",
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
			description: "Mark the control invalid.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["react-day-picker", "@radix-ui/react-popover", "@radix-ui/react-slot", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["components/calendar/calendar", "components/popover/popover", "primitives/button/button", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "input", "foreground", "muted-foreground", "accent", "accent-foreground", "primary", "primary-foreground", "destructive", "ring", "popover", "popover-foreground"],
	examples: [
		{
			title: "Trip dates",
			description: "Uncontrolled range that submits two form fields",
			code: "<div className=\"grid justify-items-start gap-1.5\">\n  <span id=\"trip\" className=\"text-sm font-medium\">Trip dates</span>\n  <DateRangePicker\n    aria-labelledby=\"trip\"\n    startName=\"checkIn\"\n    endName=\"checkOut\"\n    defaultValue={{ from: new Date(2026, 11, 3), to: new Date(2026, 11, 9) }}\n  />\n</div>",
			composition: ["form", "field"],
		},
		{
			title: "Report filter with presets",
			description: "Functions keep relative presets right on a page that stays open",
			code: "import { subDays } from \"date-fns\";\nimport { useState } from \"react\";\nimport { DateRangePicker, type DateRangeValue } from \"@/components/ui/date-range-picker\";\n\nexport function ReportPeriod() {\n  const [period, setPeriod] = useState<DateRangeValue | null>(null);\n  return (\n    <DateRangePicker\n      aria-label=\"Report period\"\n      value={period}\n      onValueChange={setPeriod}\n      max={new Date()}\n      presets={[\n        { label: \"Last 7 days\", range: () => ({ from: subDays(new Date(), 6), to: new Date() }) },\n        { label: \"Last 30 days\", range: () => ({ from: subDays(new Date(), 29), to: new Date() }) },\n      ]}\n    />\n  );\n}",
			composition: ["dashboard", "filter"],
		},
	],
	ai: {
		whenToUse:
			"Use when one choice has a first and a last day: travel, time off, report periods, booking windows, list filters. Add presets when most people want the same few periods.",
		whenNotToUse:
			"Don't use for one day (use DatePicker) or for a day with a time (use DateTimePicker). For whole months or quarters use MonthPicker. For known dates typed quickly, two DateField controls are faster.",
		commonMistakes: [
			"Waiting for a call after the first click. onValueChange runs only with a finished range or null",
			"Treating to as not included. Both days are part of the range and both are local midnight, so query up to the end of the last day",
			"Fixed Date objects for relative presets such as Last 7 days. Pass a function",
			"Leaving out aria-label and aria-labelledby, so the button is announced by its dates only",
		],
		antiPatterns: [
			{
				mistake: "DateRangePicker for a single day, picking the same day twice",
				insteadUse: "date-picker",
				why: "It takes two clicks and returns two dates where the form needs one.",
			},
			{
				mistake: "A range picker for picking a billing month",
				insteadUse: "month-picker",
				why: "People have to find the first and last day when one click on the month is enough.",
			},
			{
				mistake: "DateRangePicker to block out hours within a day",
				insteadUse: "schedule",
				why: "The range holds whole days, so the start and end times are lost.",
			},
		],
		relatedComponents: ["date-picker", "date-field", "date-time-picker", "month-picker", "calendar", "popover"],
		accessibilityNotes:
			"The trigger is a button whose name joins your label and the chosen range. The popover is a dialog that focuses the selected day; arrow keys move by day and week, Page Up and Page Down by month, Enter sets an end, Escape closes without changes. The half-finished range is announced politely. Focus returns to the trigger.",
	},
	tags: ["date", "range", "calendar", "input", "popover", "presets", "period", "booking", "filter"],
};
