import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const scheduleSchema: ComponentSchemaDefinition = {
	name: "schedule",
	displayName: "Schedule",
	description:
		"Event calendar with day, week and month views, side-by-side overlaps, an all-day row and selectable slots. No drag and drop in this version.",
	category: "component",
	subcategory: "data-display",
	props: [
		{
			name: "events",
			type: "object",
			required: true,
			description:
				"Events to show. Filter to roughly the visible period for large calendars. Type: ScheduleEvent[].",
		},
		{
			name: "date",
			type: "object",
			required: false,
			description: "Controlled day in focus. The schedule shows the period around it.",
		},
		{
			name: "defaultDate",
			type: "object",
			required: false,
			description: "Starting day when uncontrolled. Today when omitted: server HTML is then an empty frame that fills in the browser. Set this, `date` or `now` to render the calendar on the server; the browser redraws it in its own time zone.",
		},
		{
			name: "onDateChange",
			type: "function",
			required: false,
			description:
				"Called when navigation or the keyboard moves to another day. Signature: (date: Date) => void.",
		},
		{
			name: "view",
			type: "enum",
			required: false,
			description: "Controlled view.",
			enumValues: ["day", "week", "month"],
		},
		{
			name: "defaultView",
			type: "enum",
			required: false,
			default: "week",
			description: "Starting view when uncontrolled.",
			enumValues: ["day", "week", "month"],
		},
		{
			name: "onViewChange",
			type: "function",
			required: false,
			description:
				"Called when the user switches views. Signature: (view: ScheduleView) => void.",
		},
		{
			name: "onEventClick",
			type: "function",
			required: false,
			description:
				"Called when an event is clicked or activated by keyboard. Without it events are plain text. Signature: (event: ScheduleEvent) => void.",
		},
		{
			name: "onSlotSelect",
			type: "function",
			required: false,
			description:
				"Called when an empty time or day is picked. Without it the time grid has no slots to focus. Signature: (slot: ScheduleSlot) => void.",
		},
		{
			name: "slotMinutes",
			type: "number",
			required: false,
			default: 30,
			description: "Length of one slot in the day and week views. One of 15, 30, 60.",
		},
		{
			name: "weekStartsOn",
			type: "number",
			required: false,
			default: 0,
			description:
				"First column of the week, 0 for Sunday to 6 for Saturday. One of 0, 1, 2, 3, 4, 5, 6.",
		},
		{
			name: "scrollToHour",
			type: "number",
			required: false,
			default: 8,
			description: "Hour scrolled into view when the day or week view opens.",
		},
		{
			name: "maxEventsPerDay",
			type: "number",
			required: false,
			default: 3,
			description: "Rows of events in a month cell before the rest collapses.",
		},
		{
			name: "now",
			type: "object",
			required: false,
			description:
				"Fixed current time for the today marker and the time line. The live clock when omitted.",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "BCP 47 locale for dates and times.",
		},
		{
			name: "hourCycle",
			type: "enum",
			required: false,
			description: "Clock style. Follows `locale` when omitted.",
			enumValues: ["h12", "h23"],
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Translations for button and row texts. Type: Partial<ScheduleLabels>.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the frame.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the frame. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Name of the schedule.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a heading that names the schedule.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["@radix-ui/react-slot", "@radix-ui/react-toggle", "@radix-ui/react-toggle-group", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "primitives/toggle-group/toggle-group", "primitives/toggle/toggle", "lib/chart-palette", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "muted", "muted-foreground", "accent", "accent-foreground", "primary", "primary-foreground", "destructive", "ring", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6"],
	examples: [
		{
			title: "Week with overlapping events",
			description: "Literal events, a fixed clock and an all-day event",
			code: "<Schedule\n  aria-label=\"Team calendar\"\n  defaultDate={new Date(2026, 11, 22)}\n  now={new Date(2026, 11, 23, 11, 15)}\n  events={[\n    { id: \"offsite\", title: \"Team offsite\", start: new Date(2026, 11, 21), end: new Date(2026, 11, 24), allDay: true, tone: \"chart-2\" },\n    { id: \"review\", title: \"Design review\", start: new Date(2026, 11, 22, 10), end: new Date(2026, 11, 22, 12) },\n    { id: \"interview\", title: \"Interview\", start: new Date(2026, 11, 22, 11), end: new Date(2026, 11, 22, 12, 30), tone: \"chart-5\" },\n  ]}\n/>",
			composition: ["dashboard", "calendar"],
		},
		{
			title: "Create and open events",
			description: "A slot opens a create form, an event opens its details",
			code: "import { useState } from \"react\";\nimport { Schedule, type ScheduleEvent, type ScheduleSlot } from \"@/components/ui/schedule\";\n\nexport function Bookings({ events, onOpen }: { events: ScheduleEvent[]; onOpen: (id: string) => void }) {\n  const [draft, setDraft] = useState<ScheduleSlot | null>(null);\n  return (\n    <>\n      <Schedule\n        aria-label=\"Bookings\"\n        defaultView=\"week\"\n        slotMinutes={30}\n        events={events}\n        onEventClick={(event) => onOpen(event.id)}\n        onSlotSelect={setDraft}\n      />\n      {draft ? <p>New booking at {draft.start.toLocaleString()}</p> : null}\n    </>\n  );\n}",
			composition: ["calendar", "dialog", "crud"],
		},
		{
			title: "Month view on a Monday week",
			description: "Days with more than two events collapse to a button that opens the day",
			code: "<Schedule\n  aria-label=\"Content plan\"\n  defaultView=\"month\"\n  weekStartsOn={1}\n  maxEventsPerDay={2}\n  defaultDate={new Date(2026, 11, 1)}\n  events={[\n    { id: \"post\", title: \"Blog post\", start: new Date(2026, 11, 8, 9), end: new Date(2026, 11, 8, 10) },\n    { id: \"launch\", title: \"Launch week\", start: new Date(2026, 11, 14), end: new Date(2026, 11, 19), allDay: true, tone: \"chart-3\" },\n  ]}\n/>",
			composition: ["calendar"],
		},
	],
	ai: {
		whenToUse:
			"Use to show events with a start and an end on a calendar: team calendars, bookings, shifts, content plans. Set onEventClick to open details and onSlotSelect to create.",
		whenNotToUse:
			"Don't use to pick one date in a form (use DatePicker or DateTimePicker). Don't use for project tasks with dependencies (use Gantt) or a plain history (use Timeline). There is no drag and drop, resizing, recurrence or resource columns: expand repeating events into single ones first and change times in a form opened from onEventClick.",
		commonMistakes: [
			"Treating end as included. An all-day event on the 24th and 25th ends on the 26th at midnight",
			"Expecting to drag or resize events. This version has no drag and drop; edit times in a form",
			"Reusing one id for every occurrence of a repeating event. Give each occurrence its own id",
			"Telling events apart by tone alone. Put the meaning in the title too",
			"Loading years of events. Fetch the visible period in onDateChange and onViewChange",
		],
		antiPatterns: [
			{
				mistake: "Schedule as a date picker in a form",
				insteadUse: "date-time-picker",
				why: "It takes a whole page and has no form value.",
			},
			{
				mistake: "Schedule for tasks that span weeks and depend on each other",
				insteadUse: "gantt",
				why: "Week and month cells hide duration and dependencies.",
			},
			{
				mistake: "Schedule for a log of past activity",
				insteadUse: "timeline",
				why: "A log has moments, not durations, and reads best as a list.",
			},
		],
		relatedComponents: ["calendar", "date-picker", "date-time-picker", "timeline", "time-axis", "gantt", "kanban"],
		accessibilityNotes:
			"With onEventClick every event is a button named with its title, times and date, in the order shown on screen; a multi-day event has one tab stop per week. With onSlotSelect the time slots form a grid with one tab stop: arrows move by slot and day and continue into the next period, Page Up and Page Down change period, Home and End go to the ends of the week, Enter or Space selects. In the month view the day numbers work the same way. Without onSlotSelect the time area can be focused and scrolled by keyboard. Drag is never needed, so everything has a keyboard path.",
	},
	tags: ["calendar", "schedule", "events", "week", "month", "day", "agenda", "booking", "appointments", "planner"],
};
