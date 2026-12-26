import type { ComponentSchemaInput } from "@hex-core/registry";

/** Machine-readable spec for SlotPicker. */
export const slotPickerSchema: ComponentSchemaInput = {
	name: "slot-picker",
	displayName: "SlotPicker",
	description: "The free times of one day in groups such as morning and afternoon, to choose one or several from. Shows taken and nearly full times, says when a chosen time was taken meanwhile, and has empty and loading states.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "slots",
			type: "object",
			required: true,
			description: "Times of one day, in any order: { id: string; start: Date; end?: Date; state?: \"free\" | \"few\" | \"taken\"; left?: number }[]",
		},
		{
			name: "day",
			type: "object",
			required: false,
			description: "The day the slots are of. Pass it when the day can change: it tells a chosen time that was taken from one of another day",
		},
		{
			name: "multiple",
			type: "boolean",
			required: false,
			default: false,
			description: "Let the person choose several times",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled id of the chosen slot, or null for none. An array of ids when multiple",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			description: "Id chosen at first when uncontrolled. An array of ids when multiple",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the choice: (id: string, slot: SlotPickerSlot) => void, or (ids: string[]) => void when multiple",
		},
		{
			name: "groupBy",
			type: "string",
			required: false,
			default: "day-part",
			description: "\"day-part\" for morning, afternoon and evening, \"none\", or a function that gives the heading of a slot",
		},
		{
			name: "loading",
			type: "boolean",
			required: false,
			default: false,
			description: "Show placeholders instead of the slots. Leave it off for a refresh in the background",
		},
		{
			name: "onNextFree",
			type: "function",
			required: false,
			description: "Called by the button of the empty state. Without it there is no button: () => void",
		},
		{
			name: "timeZone",
			type: "string",
			required: false,
			description: "IANA time zone to show the times in. A line names it when the person's own clock differs",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale for times",
		},
		{
			name: "hourCycle",
			type: "enum",
			required: false,
			description: "12 or 24 hour clock. Follows the locale when omitted",
			enumValues: ["h12", "h23"],
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. The ids of the chosen slots are submitted under it",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a time before the form can be submitted, with or without a name. A chosen time counts while it is shown and still free. Only for one time",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every slot",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Translations for headings, states, messages and the empty state",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name of the group of times. \"Times\" when omitted",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a heading that names the group of times",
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
		npm: ["@radix-ui/react-slot", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "primitives/empty/empty", "primitives/skeleton/skeleton", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "primary", "primary-foreground", "accent", "accent-foreground", "muted", "muted-foreground", "input", "border", "destructive", "ring"],
	examples: [
		{
			title: "Times of a day",
			description: "Free, nearly full and taken times",
			code: "<SlotPicker\n  aria-label=\"Time\"\n  name=\"slot\"\n  defaultValue=\"b\"\n  slots={[\n    { id: \"a\", start: new Date(2026, 11, 24, 9) },\n    { id: \"b\", start: new Date(2026, 11, 24, 10), state: \"few\", left: 2 },\n    { id: \"c\", start: new Date(2026, 11, 24, 14), state: \"taken\" },\n    { id: \"d\", start: new Date(2026, 11, 24, 18) },\n  ]}\n/>",
			composition: ["form", "booking"],
		},
		{
			title: "A day, then a time",
			description: "With DateStrip, loading and a way to the next free day",
			code: "import { useState } from \"react\";\nimport { DateStrip } from \"@/components/ui/date-strip\";\nimport { SlotPicker, type SlotPickerSlot } from \"@/components/ui/slot-picker\";\n\nexport function PickTime({ day, onDay, slots, loading, nextFreeDay }: {\n  day: Date;\n  onDay: (day: Date) => void;\n  slots: SlotPickerSlot[];\n  loading: boolean;\n  nextFreeDay: Date;\n}) {\n  const [slot, setSlot] = useState<string | null>(null);\n  return (\n    <div className=\"grid gap-4\">\n      <DateStrip aria-label=\"Day\" value={day} onValueChange={onDay} />\n      <SlotPicker\n        aria-label=\"Time\"\n        day={day}\n        slots={slots}\n        loading={loading}\n        value={slot}\n        onValueChange={setSlot}\n        onNextFree={() => onDay(nextFreeDay)}\n      />\n    </div>\n  );\n}",
			composition: ["booking", "date-strip"],
		},
	],
	ai: {
		whenToUse:
			"Use to choose one or several times from those a system offers: appointments, pickup and delivery windows, room bookings. Pair it with DateStrip or Calendar for the day.",
		whenNotToUse:
			"Don't use for any time the person likes (use TimePicker). Don't use to show a day with its events (use Schedule) or for choices that are not times (use RadioCardGroup or ToggleGroup).",
		commonMistakes: [
			"Leaving out day while the person can change the day. An empty day then cannot tell that the chosen time was taken",
			"Removing a taken slot and also clearing value. Leave value alone: the picker says that the time was taken",
			"Marking the person's own held slot as taken in the data. The picker then warns that they lost it",
			"Setting loading for a background refresh. The times vanish under the person's finger; pass the new slots instead",
			"Reusing an id for the same hour on another day. Every slot needs its own id",
		],
		antiPatterns: [
			{
				mistake: "SlotPicker with every minute of the day",
				insteadUse: "time-picker",
				why: "Hundreds of tiles are slow to scan. A time field takes any time.",
			},
			{
				mistake: "SlotPicker with the times of a whole week",
				insteadUse: "schedule",
				why: "The groups are parts of one day, so equal times would stand side by side.",
			},
		],
		relatedComponents: ["date-strip", "time-picker", "schedule", "radio-group", "toggle-group"],
		accessibilityNotes:
			"One time is a role=\"radiogroup\" of native radios: one tab stop, and the arrow keys move and choose. Several times are native checkboxes in a role=\"group\": the arrow keys move and Space chooses. Every heading names a nested group. A slot is named with its time and state, such as \"10:00 AM, 2 left\". Taken slots are disabled, struck through and say so in text. A chosen slot that was taken is announced as an alert and stays on screen, no longer checked. A form sent without a required time says so and moves focus to the times, or to the next free day button. Loading and the number of times are announced. After the next free day button, focus moves to the new times. Targets are at least 44px high.",
	},
	tags: ["time", "slot", "appointment", "booking", "availability", "reservation", "picker"],
};
