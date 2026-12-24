import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const traceSchema: ComponentSchemaDefinition = {
	name: "trace",
	displayName: "Trace",
	description:
		"Nested, timed spans of one agent run drawn as a waterfall. Shows where the time went, what ran inside what, and which span failed.",
	category: "ai",
	subcategory: "agent",
	props: [
		{
			name: "spans",
			type: "object",
			required: true,
			description:
				'Array of `TraceSpan`: { id: string; name: string; kind?: "agent" | "model" | "tool" | "retrieval" | "step"; state?: "pending" | "running" | "result" | "error"; startMs: number; durationMs?: number; detail?: ReactNode; children?: TraceSpan[] }. `startMs` counts from the start of the run, for nested spans too. `state` defaults to "result" and `kind` to "step", which also stands in for a kind it does not know.',
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Trace",
			description: "Name of the trace: shown in the header and read as the accessible name of the list.",
		},
		{
			name: "totalMs",
			type: "number",
			required: false,
			description:
				"Length of the time axis in milliseconds. Defaults to the end of the last span. Pass the elapsed time while a run is live. A value shorter than the spans is ignored.",
		},
		{
			name: "collapsedIds",
			type: "object",
			required: false,
			description: "string[] of collapsed span ids. Pass together with onCollapsedIdsChange to control them.",
		},
		{
			name: "defaultCollapsedIds",
			type: "object",
			required: false,
			description: "string[] of span ids collapsed at first when uncontrolled. Everything is open by default, including spans that arrive later.",
		},
		{
			name: "onCollapsedIdsChange",
			type: "function",
			required: false,
			description: "Called with the full new list when a span is collapsed or expanded. Signature: (ids: string[]) => void.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts for translation: kinds ({ agent, model, tool, retrieval, step }), count(spans), failures(errors), pending, running, runningSoFar, failed, done, startedAt(time), inside(name)",
		},
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the root." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [],
	slots: [
		{
			name: "spans[].detail",
			description: "Extra content under a span's name: arguments, token counts or the error message.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils", "lib/chart-palette"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["card", "card-foreground", "border", "foreground", "muted-foreground", "destructive", "ring", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5"],
	examples: [
		{
			title: "Finished run with nested calls",
			description: "One agent span with a tool call and a model call inside it.",
			code: '<Trace\n  label="Support run"\n  spans={[\n    {\n      id: "run",\n      name: "support-agent",\n      kind: "agent",\n      startMs: 0,\n      durationMs: 2400,\n      children: [\n        { id: "search", name: "searchDocs", kind: "tool", startMs: 100, durationMs: 600 },\n        { id: "draft", name: "Draft answer", kind: "model", startMs: 700, durationMs: 1700, detail: "3,120 tokens in, 284 out" },\n      ],\n    },\n  ]}\n/>',
			composition: ["agent", "trace", "debugging"],
		},
		{
			title: "Failed span",
			description: "The error message goes in detail, and the header counts the failures.",
			code: '<Trace\n  label="Nightly sync"\n  spans={[\n    { id: "fetch", name: "fetchOrders", kind: "tool", startMs: 0, durationMs: 900 },\n    { id: "write", name: "writeOrders", kind: "tool", state: "error", startMs: 900, durationMs: 1500, detail: "Timed out after 1.5s" },\n  ]}\n/>',
			composition: ["agent", "trace", "error"],
		},
		{
			title: "Live run",
			description: "Leave out durationMs while a span runs and pass the elapsed time, so its bar grows to the end of the axis.",
			code: '<Trace label="Live run" totalMs={elapsedMs} spans={spans} />',
			composition: ["agent", "trace", "streaming"],
		},
	],
	ai: {
		whenToUse:
			"To debug or explain one agent run: how long each model call, tool call and retrieval took, which ran in parallel, what nested inside what, and what failed. Map OpenTelemetry-style spans to it by subtracting the start of the run from each start time.",
		whenNotToUse:
			"Use Plan for the steps an agent proposes before it runs. Use Task for a flat checklist of live progress shown to an end user. Use ToolCall for the input and output of one call. Use ChainOfThought for the model's reasoning. Use Timeline for events with dates rather than durations.",
		commonMistakes: [
			"Passing epoch timestamps as startMs: every bar lands at the far end. Subtract the start of the run first",
			"Giving nested spans a start relative to their parent: every startMs counts from the start of the run",
			"Sending durationMs: 0 for a span that is still running: leave it out and set state to running",
			"Reusing an id for a retry: collapsing one would collapse both. Ids must be unique in the whole trace",
		],
		antiPatterns: [
			{
				mistake: "Showing a full trace to an end user as the progress of their request",
				insteadUse: "task",
				why: "End users want to know which step is running. Milliseconds and nested spans are for the people who build the agent.",
			},
			{
				mistake: "Putting the JSON arguments and result of a call in detail",
				insteadUse: "tool-call",
				why: "ToolCall formats and collapses arguments and results. Keep detail to one line and open a ToolCall beside the trace.",
			},
			{
				mistake: "Using a trace as a dated activity log",
				insteadUse: "timeline",
				why: "Every bar is positioned on one time axis, so events hours apart shrink to slivers. Timeline lists dated events.",
			},
		],
		relatedComponents: ["task", "tool-call", "plan", "chain-of-thought", "timeline", "context"],
		accessibilityNotes:
			"Nested lists, so a screen reader announces depth and count. A span with content has a disclosure button (aria-expanded; Enter or Space toggles). The bars are hidden from assistive technology, and each row gives its kind, duration and start time in text. A failure is written as the word Failed, not only shown in color. The bars are hidden on narrow screens, where the durations stay. The pulse of a running span stops under reduced motion.",
	},
	tags: ["ai", "agent", "trace", "span", "waterfall", "observability", "latency", "debugging"],
};
