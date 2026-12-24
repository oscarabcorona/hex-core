import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const indicatorSchema: ComponentSchemaDefinition = {
	name: "indicator",
	displayName: "Indicator",
	description:
		"A small dot or count pinned to a corner of another element, with text for screen readers and an optional pulse for ongoing activity.",
	category: "primitive",
	subcategory: "feedback",
	props: [
		{ name: "label", type: "string", required: true, description: "What the mark means, read by screen readers. Include the number, such as 3 unread messages." },
		{ name: "count", type: "number", required: false, description: "Number to show. Without it the mark is a dot. Zero hides the mark." },
		{ name: "max", type: "number", required: false, default: 99, description: "Highest number shown before it becomes 99+." },
		{ name: "showZero", type: "boolean", required: false, default: false, description: "Show the mark when count is zero." },
		{ name: "placement", type: "enum", required: false, default: "top-end", description: "Corner to pin to. Follows the text direction.", enumValues: ["top-start", "top-end", "bottom-start", "bottom-end"] },
		{ name: "overlap", type: "enum", required: false, default: "square", description: "Shape of the child, so the mark sits on its edge.", enumValues: ["square", "circle"] },
		{ name: "tone", type: "enum", required: false, default: "destructive", description: "Color of the mark.", enumValues: ["primary", "destructive", "neutral"] },
		{ name: "processing", type: "boolean", required: false, default: false, description: "Pulse to show ongoing activity. Hidden when reduced motion is preferred." },
		{ name: "children", type: "ReactNode", required: true, description: "The element the mark is pinned to." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes for the wrapper." },
		{ name: "ref", type: "object", required: false, description: "Ref to the wrapper. Needs React 19." },
	],
	variants: [
		{
			name: "tone",
			description: "Color of the mark.",
			values: [
				{ value: "primary", description: "Primary color.", useWhen: "something new that is not urgent" },
				{ value: "destructive", description: "Destructive color.", useWhen: "unread items or problems that need attention" },
				{ value: "neutral", description: "Gray.", useWhen: "a plain count, such as items in a cart" },
			],
			default: "destructive",
		},
		{
			name: "placement",
			description: "Corner the mark is pinned to.",
			values: [
				{ value: "top-start", description: "Top corner at the start of the line.", useWhen: "the end corner already holds a control" },
				{ value: "top-end", description: "Top corner at the end of the line.", useWhen: "counts and unread marks, where people expect them" },
				{ value: "bottom-start", description: "Bottom corner at the start of the line.", useWhen: "the other corners are taken" },
				{ value: "bottom-end", description: "Bottom corner at the end of the line.", useWhen: "presence on an avatar" },
			],
			default: "top-end",
		},
		{
			name: "overlap",
			description: "Shape of the element underneath.",
			values: [
				{ value: "square", description: "Centers the mark on the corner of the box.", useWhen: "buttons, cards and square thumbnails" },
				{ value: "circle", description: "Moves the mark in to the edge of the circle.", useWhen: "avatars and round buttons" },
			],
			default: "square",
		},
	],
	slots: [{ name: "children", description: "The element the mark is pinned to.", required: true, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["primary", "primary-foreground", "destructive", "destructive-foreground", "muted-foreground", "background"],
	examples: [
		{
			title: "Unread count",
			description: "A capped count on a button",
			code: '<Indicator count={120} label="120 unread messages">\n  <Button variant="outline">Inbox</Button>\n</Indicator>',
			composition: ["notification", "toolbar"],
		},
		{
			title: "Ongoing activity",
			description: "A pulsing dot while a job runs",
			code: '<Indicator processing tone="primary" label="Deployment in progress">\n  <div className="rounded-md border px-3 py-2 text-sm">Production</div>\n</Indicator>',
			composition: ["status", "dashboard"],
		},
	],
	ai: {
		whenToUse:
			"Use to attach an unread count, a new mark or a live dot to a button, icon or avatar without changing its layout.",
		whenNotToUse:
			"Don't use for a label that stands on its own (use badge). Don't use for a state that needs words, such as a service being down (use status). Don't use to show that content is loading (use loading).",
		commonMistakes: [
			"A label with only the number: write 3 unread messages, not 3",
			"Capping the label as well as the count: the label can give the real number",
			"Pinning a mark to every item in a list, so none of them stands out",
			"Using the square overlap on an avatar, which leaves the mark floating outside the circle",
		],
		antiPatterns: [
			{ mistake: "Showing whether a service is up with a dot alone", insteadUse: "status", why: "Sighted users can't read the hidden label, so they would depend on color. Status shows the words." },
			{ mistake: "Showing a count that is not attached to anything", insteadUse: "badge", why: "Badge flows in the text; Indicator is positioned over a child." },
		],
		relatedComponents: ["badge", "status", "avatar", "button"],
		accessibilityNotes:
			"The mark is hidden from assistive tech and the label is hidden text read right after the element it is pinned to. It is not part of a button's own name, so people who tab to the button won't hear it: also put the count in the button's aria-label when it matters. Changes are not announced; use a live region for that. The pulse is removed when reduced motion is preferred.",
	},
	tags: ["indicator", "dot", "count", "notification", "unread", "badge", "presence"],
};
