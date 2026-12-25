import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const contextSchema: ComponentSchemaDefinition = {
	name: "context",
	displayName: "ContextMeter",
	description:
		"Shows how much of a model's context window is used, what fills it, and what the conversation has cost so far. Exported as ContextMeter.",
	category: "ai",
	subcategory: "agent",
	props: [
		{ name: "used", type: "number", required: true, description: "Tokens in the context now. May go over `max`: the real number is still shown.", constraints: { min: 0 } },
		{ name: "max", type: "number", required: true, description: "Size of the model's context window, in tokens.", constraints: { min: 1 } },
		{
			name: "segments",
			type: "object",
			required: false,
			description:
				"What fills the context: array of { id: string; label: string; tokens: number }. Draws one color per part and a legend. The parts should add up to `used`. Parts with 0 tokens are left out.",
		},
		{ name: "cost", type: "number", required: false, description: "Cost so far, in units of `currency`. Amounts under one cent get 4 decimals.", constraints: { min: 0 } },
		{ name: "currency", type: "string", required: false, default: "USD", description: "ISO 4217 code of the cost." },
		{
			name: "locale",
			type: "string",
			required: false,
			default: "en-US",
			description: "Locale for numbers and money. Fixed by default so the server and the browser render the same text.",
		},
		{ name: "label", type: "string", required: false, default: "Context window", description: "Name of the meter, visible and read by screen readers." },
		{ name: "warningAt", type: "number", required: false, default: 0.75, description: "Share of the window (0 to 1) from which it reads \"Filling up\".", constraints: { min: 0, max: 1 } },
		{ name: "dangerAt", type: "number", required: false, default: 0.9, description: "Share of the window (0 to 1) from which it reads \"Almost full\".", constraints: { min: 0, max: 1 } },
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts for translation: usage(used, max), valueText(used, max, percent), warning, danger, over, parts(label), cost",
		},
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the root." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils", "lib/chart-palette"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "muted-foreground", "primary", "secondary", "background", "destructive", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6"],
	examples: [
		{
			title: "Usage and cost",
			description: "The numbers a chat header needs.",
			code: "<ContextMeter used={47000} max={200000} cost={0.42} />",
			composition: ["chat", "context", "cost"],
		},
		{
			title: "What fills the context",
			description: "One color per part, with a legend.",
			code: '<ContextMeter\n  used={84200}\n  max={200000}\n  segments={[\n    { id: "system", label: "System prompt", tokens: 6200 },\n    { id: "tools", label: "Tools", tokens: 14000 },\n    { id: "files", label: "Files", tokens: 38000 },\n    { id: "messages", label: "Messages", tokens: 26000 },\n  ]}\n/>',
			composition: ["agent", "context", "breakdown"],
		},
		{
			title: "Earlier warning",
			description: "Lower thresholds, for an agent that needs room for a long answer.",
			code: "<ContextMeter used={130000} max={200000} warningAt={0.6} dangerAt={0.8} />",
			composition: ["agent", "context", "warning"],
		},
	],
	ai: {
		whenToUse:
			"In a chat header, next to a composer or in an agent dashboard, when the user benefits from knowing how full the model's context is, what takes the space, or what the conversation costs.",
		whenNotToUse:
			"Use Progress for work that runs to completion. Use Trace for where the time of a run went. Skip it in consumer chat where the app compacts the context by itself: a Marker saying so is enough.",
		commonMistakes: [
			"Adding up the tokens of every request: `used` is the size of the current context, not the total billed. The total belongs in the cost",
			"Passing the window size without subtracting the tokens you reserve for the answer: the meter shows room that is not there",
			"Sending segments that do not add up to `used`: the bar follows the segments and the numbers follow `used`, so they disagree",
			"Setting warningAt above dangerAt: the warning step is never shown",
		],
		antiPatterns: [
			{
				mistake: "Using the meter to show how far a task has come",
				insteadUse: "progress",
				why: "This is a gauge, not a task: a full context is a problem, while a full progress bar is success.",
			},
			{
				mistake: "Showing a nearly full meter as the only sign that messages were dropped",
				insteadUse: "marker",
				why: "The meter falls after compacting and nobody knows why. A marker in the conversation says what happened and where.",
			},
		],
		relatedComponents: ["marker", "trace", "progress", "composer", "conversation"],
		accessibilityNotes:
			"Uses role=\"meter\" with the exact token numbers and the level in aria-valuetext. The level is written as text (Filling up, Almost full, Over the limit), so it never relies on color, and the legend repeats every part with its size. It is not a live region: if reaching the limit must be announced, add a Marker to the conversation. The bar stops animating under reduced motion.",
	},
	tags: ["ai", "agent", "context", "tokens", "usage", "cost", "meter"],
};
