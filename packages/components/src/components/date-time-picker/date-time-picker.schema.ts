import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const dateTimePickerSchema: ComponentSchemaDefinition = {
	name: "date-time-picker",
	displayName: "Date Time Picker",
	description:
		"Date and time in one popover with one Date value. 12-hour or 24-hour clock, limits, and a time row you can type or step.",
	category: "component",
	subcategory: "input",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description:
				"Controlled date and time. Pass `null` for none; leave undefined for uncontrolled use. Type: Date | null.",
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
				"Called with one Date holding both the day and the time, or `null` when cleared. Signature: (value: Date | null) => void.",
		},
		{
			name: "min",
			type: "object",
			required: false,
			description: "Earliest allowed moment. An earlier choice moves to it. With AM / PM, a typed hour outside the limits takes the other half of the day when that is allowed.",
		},
		{
			name: "max",
			type: "object",
			required: false,
			description: "Latest allowed moment. A later choice moves to it.",
		},
		{
			name: "hourCycle",
			type: "enum",
			required: false,
			description:
				"Clock style: `h12` with AM / PM or `h23` from 00 to 23. Follows `locale` when omitted.",
			enumValues: ["h12", "h23"],
		},
		{
			name: "minuteStep",
			type: "number",
			required: false,
			default: 1,
			description: "Minutes added or removed by the Up and Down keys.",
		},
		{
			name: "defaultTime",
			type: "string",
			required: false,
			default: "00:00",
			description: "Time given to the first day picked, as 24-hour `HH:MM`.",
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
			description: "BCP 47 locale for the trigger, calendar and time labels.",
		},
		{
			name: "weekStartsOn",
			type: "number",
			required: false,
			description:
				"First column of the calendar, 0 for Sunday to 6 for Saturday. One of 0, 1, 2, 3, 4, 5, 6.",
		},
		{
			name: "placeholder",
			type: "string",
			required: false,
			default: "Pick a date and time",
			description: "Trigger text when there is no value.",
		},
		{
			name: "clearLabel",
			type: "string",
			required: false,
			default: "Clear",
			description: "Text of the button that empties the value.",
		},
		{
			name: "doneLabel",
			type: "string",
			required: false,
			default: "Done",
			description: "Text of the button that closes the popover.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			description: "Disable the trigger and leave the value out of form submission.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			description: "Block form submission without a value, and hide the clear button.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Submits local time as `YYYY-MM-DDTHH:MM`.",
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
			description: "Name of the control. The chosen value is added to it for screen readers.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a visible label. The chosen value is added to it for screen readers.",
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
			title: "Appointment",
			description: "12-hour clock that submits local time in a form",
			code: "<div className=\"grid justify-items-start gap-1.5\">\n  <span id=\"starts\" className=\"text-sm font-medium\">Starts at</span>\n  <DateTimePicker\n    aria-labelledby=\"starts\"\n    name=\"startsAt\"\n    hourCycle=\"h12\"\n    defaultValue={new Date(2026, 11, 24, 14, 30)}\n  />\n</div>",
			composition: ["form", "field"],
		},
		{
			title: "Limits on a 24-hour clock",
			description: "A choice outside the limits moves to the nearest allowed moment",
			code: "import { useState } from \"react\";\nimport { DateTimePicker } from \"@/components/ui/date-time-picker\";\n\nexport function PublishAt() {\n  const [publishAt, setPublishAt] = useState<Date | null>(null);\n  return (\n    <DateTimePicker\n      aria-label=\"Publish at\"\n      hourCycle=\"h23\"\n      minuteStep={15}\n      defaultTime=\"09:00\"\n      min={new Date()}\n      value={publishAt}\n      onValueChange={setPublishAt}\n    />\n  );\n}",
			composition: ["form", "validation"],
		},
	],
	ai: {
		whenToUse:
			"Use when a day and a time belong together: appointments, reminders, publish times, deadlines.",
		whenNotToUse:
			"Don't use for a day alone (use DatePicker or DateField) or a time alone (use TimePicker). To pick a free place in a calendar with other events use Schedule.",
		commonMistakes: [
			"Sending the form value as if it were UTC. It is local YYYY-MM-DDTHH:MM without a zone; send value.toISOString() or the zone too",
			"Expecting a call when only the time was set. There is no value until a day is picked",
			"Leaving defaultTime at 00:00 for daytime events, so a picked day silently means midnight",
			"Leaving out aria-label and aria-labelledby, so the button is announced by its value only",
		],
		antiPatterns: [
			{
				mistake: "DateTimePicker when only the day matters, such as a birthday",
				insteadUse: "date-field",
				why: "People must set a time that means nothing, and it can move the date in another time zone.",
			},
			{
				mistake: "DateTimePicker for opening hours that repeat every week",
				insteadUse: "time-picker",
				why: "A repeating time has no date, so the stored day is noise.",
			},
			{
				mistake: "DateTimePicker for booking around existing events",
				insteadUse: "schedule",
				why: "People cannot see what is taken.",
			},
		],
		relatedComponents: ["date-picker", "date-field", "time-picker", "date-range-picker", "schedule", "popover"],
		accessibilityNotes:
			"The trigger name joins your label and the value. In the dialog the calendar follows the usual grid keys; hour and minute are spinbuttons (type digits, Up and Down to step, Left and Right to move) and AM / PM is a native select. Escape or Done closes and returns focus to the trigger.",
	},
	tags: ["date", "time", "datetime", "calendar", "input", "popover", "schedule", "appointment"],
};
