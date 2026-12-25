import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const statusSchema: ComponentSchemaDefinition = {
	name: "status",
	displayName: "Status",
	description:
		"A dot and a visible label for the state of a person or service: online, away, busy or offline. Each state has its own dot shape as well as color.",
	category: "primitive",
	subcategory: "feedback",
	props: [
		{ name: "status", type: "enum", required: true, description: "The state to show. Sets the dot's color and shape.", enumValues: ["online", "away", "busy", "offline"] },
		{ name: "size", type: "enum", required: false, default: "md", description: "Size of the dot and label.", enumValues: ["sm", "md"] },
		{ name: "children", type: "ReactNode", required: false, description: "Label beside the dot. Defaults to the English name of the state." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root span. Needs React 19." },
	],
	variants: [
		{
			name: "status",
			description: "The state, shown by color, shape and label.",
			values: [
				{ value: "online", description: "Solid dot.", useWhen: "a person is available, or a service is working" },
				{ value: "away", description: "Half-filled dot.", useWhen: "a person is idle, or a service is degraded" },
				{ value: "busy", description: "Dot with a bar.", useWhen: "a person must not be disturbed, or a service is down" },
				{ value: "offline", description: "Hollow dot.", useWhen: "a person has left, or a service is turned off" },
			],
			default: "none (required)",
		},
		{
			name: "size",
			description: "Size of the dot and label.",
			values: [
				{ value: "sm", description: "12px label.", useWhen: "table cells and secondary lines" },
				{ value: "md", description: "14px label.", useWhen: "headers, cards and lists" },
			],
			default: "md",
		},
	],
	slots: [{ name: "children", description: "Label beside the dot.", required: false, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground", "chart-2", "chart-4", "primary", "destructive", "destructive-foreground", "muted-foreground"],
	examples: [
		{
			title: "Presence",
			description: "The four states with their default labels",
			code: '<div className="flex flex-wrap gap-4">\n  <Status status="online" />\n  <Status status="away" />\n  <Status status="busy" />\n  <Status status="offline" />\n</div>',
			composition: ["presence", "team"],
		},
		{
			title: "Service health",
			description: "Your own words for the same states",
			code: '<div className="grid gap-2">\n  <Status status="online" size="sm">API: working</Status>\n  <Status status="away" size="sm">Email: delayed</Status>\n</div>',
			composition: ["dashboard", "health"],
		},
	],
	ai: {
		whenToUse:
			"Use for the current state of a person, device or service, in lists, tables and headers. Write your own label when the default word is too general.",
		whenNotToUse:
			"Don't use for a message the user must act on (use alert). Don't use for a category or a workflow stage (use badge). Don't use for a dot on the corner of an avatar (use indicator).",
		commonMistakes: [
			"Hiding the label to save space, which leaves only the dot",
			"A label that disagrees with the state, such as a solid dot beside Not available",
			"Using it for progress: these are states, not steps",
		],
		antiPatterns: [
			{ mistake: "Placing a status over the corner of an avatar", insteadUse: "indicator", why: "Indicator handles the position and overlap; Status is laid out in the text." },
			{ mistake: "Showing order stages such as Paid or Shipped", insteadUse: "badge", why: "Presence states don't map to a workflow, and the dot shapes would mislead." },
		],
		relatedComponents: ["indicator", "badge", "avatar", "alert"],
		accessibilityNotes:
			"The label is always visible text and the dot is hidden from assistive tech. The four dots differ in shape too, for people who can't tell the colors apart. A change is not announced: put the status in an element with aria-live='polite' if people need to hear it.",
	},
	tags: ["status", "presence", "online", "offline", "busy", "health", "dot"],
};
