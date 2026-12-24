import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const monthPickerSchema: ComponentSchemaDefinition = {
	name: "month-picker",
	displayName: "Month Picker",
	description:
		"Inline grid for picking a whole month, quarter or year, with page navigation, limits and full grid keyboard support.",
	category: "component",
	subcategory: "input",
	props: [
		{
			name: "granularity",
			type: "enum",
			required: false,
			default: "month",
			description: "What one cell stands for.",
			enumValues: ["month", "quarter", "year"],
		},
		{
			name: "value",
			type: "object",
			required: false,
			description:
				"Controlled value: any date inside the period. Pass `null` for none; leave undefined for uncontrolled use. Type: Date | null.",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description:
				"Starting value when uncontrolled. A form reset returns to it. Type: Date | null.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the first day of the chosen period, at local midnight. Signature: (value: Date | null) => void.",
		},
		{
			name: "defaultViewDate",
			type: "object",
			required: false,
			description: "Date whose page shows first when there is no value. Today when omitted.",
		},
		{
			name: "min",
			type: "object",
			required: false,
			description: "Earliest selectable period, given as any date inside it.",
		},
		{
			name: "max",
			type: "object",
			required: false,
			description: "Latest selectable period, given as any date inside it.",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale for month names.",
		},
		{
			name: "previousLabel",
			type: "string",
			required: false,
			description: "Name of the button that goes one page back.",
		},
		{
			name: "nextLabel",
			type: "string",
			required: false,
			description: "Name of the button that goes one page forward.",
		},
		{
			name: "formatQuarter",
			type: "function",
			required: false,
			description: "Text of a quarter cell, called with 1 to 4. Defaults to Q1 to Q4. Also starts the cell's accessible name, before the year",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every cell and leave the value out of form submission.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			description: "Block form submission without a value.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Submits `YYYY-MM`, `YYYY-Q1` to `YYYY-Q4`, or `YYYY`.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the panel.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the panel. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Name of the picker.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a visible label that names the picker.",
		},
		{
			name: "aria-describedby",
			type: "string",
			required: false,
			description: "Id of hint or error text.",
		},
	],
	variants: [
		{
			name: "granularity",
			description: "What one cell of the grid stands for",
			default: "month",
			values: [
				{
					value: "month",
					description: "Twelve months of one year",
					useWhen: "Billing months, statements, card expiry, monthly reports",
				},
				{
					value: "quarter",
					description: "Four quarters of one year",
					useWhen: "Financial reports, goals and planning by quarter",
				},
				{
					value: "year",
					description: "Twelve years per page",
					useWhen: "Fiscal year, model year or graduation year",
				},
			],
		},
	],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["primary", "primary-foreground", "accent", "accent-foreground", "muted-foreground", "foreground", "ring"],
	examples: [
		{
			title: "Billing month",
			description: "Inline panel limited to one year",
			code: "<MonthPicker\n  aria-label=\"Billing month\"\n  name=\"month\"\n  className=\"rounded-md border\"\n  defaultValue={new Date(2026, 4, 1)}\n  min={new Date(2026, 0, 1)}\n  max={new Date(2026, 11, 31)}\n/>",
			composition: ["form", "date"],
		},
		{
			title: "Quarter",
			description: "The same grid with four quarters",
			code: "<MonthPicker\n  aria-label=\"Report quarter\"\n  granularity=\"quarter\"\n  className=\"rounded-md border\"\n  defaultValue={new Date(2026, 9, 1)}\n/>",
			composition: ["report", "date"],
		},
		{
			title: "In a popover",
			description: "Compose with Popover and Button when space is short",
			code: "import { useState } from \"react\";\nimport { Button } from \"@/components/ui/button\";\nimport { MonthPicker } from \"@/components/ui/month-picker\";\nimport { Popover, PopoverContent, PopoverTrigger } from \"@/components/ui/popover\";\n\nexport function StatementMonth() {\n  const [open, setOpen] = useState(false);\n  const [month, setMonth] = useState<Date | null>(new Date(2026, 11, 1));\n  return (\n    <Popover open={open} onOpenChange={setOpen}>\n      <PopoverTrigger asChild>\n        <Button variant=\"outline\">\n          {month ? month.toLocaleDateString(\"en-US\", { month: \"long\", year: \"numeric\" }) : \"Pick a month\"}\n        </Button>\n      </PopoverTrigger>\n      <PopoverContent className=\"w-auto p-0\" aria-label=\"Statement month\">\n        <MonthPicker\n          aria-label=\"Statement month\"\n          value={month}\n          onValueChange={(next) => {\n            setMonth(next);\n            setOpen(false);\n          }}\n        />\n      </PopoverContent>\n    </Popover>\n  );\n}",
			composition: ["popover", "form"],
		},
	],
	ai: {
		whenToUse:
			"Use when the answer is a period and not a day: billing month, statement, quarter for a report, fiscal year.",
		whenNotToUse:
			"Don't use when the exact day matters (use DatePicker). Don't use for periods that start or end mid-month (use DateRangePicker). For birth years use DateField, typing is faster than paging.",
		commonMistakes: [
			"Treating the value as a moment. It is the first day of the period at local midnight, so compute the end yourself",
			"Expecting a popover. The panel is inline; wrap it in Popover for a compact trigger",
			"Formatting a quarter from the month number in the form handler. The form value already is YYYY-Q1 to YYYY-Q4",
		],
		antiPatterns: [
			{
				mistake: "MonthPicker followed by a second control for the day",
				insteadUse: "date-picker",
				why: "Two steps and two values for one date; the calendar already moves between months.",
			},
			{
				mistake: "MonthPicker as a view filter with two or three fixed choices",
				insteadUse: "segmented-control",
				why: "A year of buttons hides a choice that fits in one row.",
			},
			{
				mistake: "MonthPicker twice for a span of months",
				insteadUse: "date-range-picker",
				why: "Two grids do not keep the ends in order.",
			},
		],
		relatedComponents: ["date-picker", "date-range-picker", "date-field", "calendar", "popover"],
		accessibilityNotes:
			"Follows the grid pattern with one tab stop. Left and Right move by one, Up and Down by a row, Home and End to the ends of the row, Ctrl+Home and Ctrl+End to the ends of the page, Page Up and Page Down by a page, Enter or Space selects. Cells are named by their visible text with the year, the selected cell has aria-selected, and the current period has aria-current plus an underline.",
	},
	tags: ["date", "month", "quarter", "year", "calendar", "input", "period", "billing", "grid"],
};
