import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const tourSchema: ComponentSchemaDefinition = {
	name: "tour",
	displayName: "Tour",
	description:
		"Step-by-step product tour that highlights elements, scrolls them into view and explains them, with keyboard support and focus return.",
	category: "component",
	subcategory: "overlay",
	props: [
		{
			name: "steps",
			type: "object",
			required: true,
			description:
				"Steps in order: { target?, title, content?, side? }[]. target is a CSS selector or ref; without one the card is centered. side is top, bottom, start or end.",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "Open state, when controlled.",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "Whether the tour starts open.",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description:
				"Called when the tour asks to open or close. Signature: (open: boolean) => void.",
		},
		{
			name: "step",
			type: "number",
			required: false,
			description: "Current step from 0, when controlled.",
		},
		{
			name: "defaultStep",
			type: "number",
			required: false,
			default: 0,
			description: "Step to start at, from 0.",
		},
		{
			name: "onStepChange",
			type: "function",
			required: false,
			description:
				"Called when the user moves to another step, and when closing resets the tour. Signature: (step: number) => void.",
		},
		{
			name: "onComplete",
			type: "function",
			required: false,
			description: "Called when the last step is finished. Signature: () => void.",
		},
		{
			name: "onSkip",
			type: "function",
			required: false,
			description:
				"Called when the user leaves early, by the skip button or Escape. Signature: () => void.",
		},
		{
			name: "padding",
			type: "number",
			required: false,
			default: 6,
			description: "Pixels between the target and its highlight.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Replacement texts: { next, back, skip, finish, progress(step, total) }.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional CSS classes, merged last.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the card. Null while closed. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: [
			"primitives/button/button",
			"primitives/focus-trap/focus-trap",
			"primitives/portal/portal",
			"lib/utils",
		],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"background",
		"popover",
		"popover-foreground",
		"muted-foreground",
		"foreground",
		"ring",
	],
	examples: [
		{
			title: "Welcome message",
			description: "One step with no target, centered in the window.",
			code: '<Tour defaultOpen steps={[{ title: "Welcome to Orders", content: "Everything you sell is listed here." }]} />',
			composition: ["onboarding", "welcome"],
		},
		{
			title: "Point at elements",
			description: "Targets by selector, started from a button.",
			code: 'function OrdersTour() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button onClick={() => setOpen(true)}>Take the tour</Button>\n      <Tour\n        open={open}\n        onOpenChange={setOpen}\n        steps={[\n          { target: "#search", title: "Search", content: "Find any order by number." },\n          { target: "#new-order", title: "Create", content: "Start an order here.", side: "end" },\n        ]}\n      />\n    </>\n  );\n}',
			composition: ["onboarding", "button", "help"],
		},
		{
			title: "Remember that it was seen",
			description: "Both ways out are reported.",
			code: "<Tour steps={steps} defaultOpen={!seen} onComplete={markSeen} onSkip={markSeen} />",
			composition: ["onboarding", "persistence"],
		},
	],
	ai: {
		whenToUse:
			"Use to introduce a new or complex screen in three to five short steps, started by the user or shown once.",
		whenNotToUse:
			"Do not use to explain a single control (use tooltip or popover), for a process the user must carry out (use stepper), or to open a dialog halfway: a tour can run over a dialog that is already open, not open one.",
		commonMistakes: [
			"Opening it on every visit: store that it was completed or skipped",
			"Asking the user to click the highlighted element: the page cannot be used during the tour",
			"Targeting elements that only exist after an interaction, which leaves the card centered",
		],
		antiPatterns: [
			{
				mistake: "Explaining one icon with a one-step tour",
				insteadUse: "tooltip",
				why: "A tooltip is there whenever it is needed and does not interrupt.",
			},
			{
				mistake: "Collecting setup details in tour steps",
				insteadUse: "stepper",
				why: "Stepper shows progress through real input and lets users return to a step.",
			},
			{
				mistake: "Announcing a release in a tour with no targets",
				insteadUse: "dialog",
				why: "Without anything to point at, a dialog is simpler and closes in one action.",
			},
		],
		relatedComponents: ["tooltip", "popover", "stepper", "dialog", "focus-trap"],
		accessibilityNotes:
			"Each step is a modal dialog named by its title and described by its content. Focus moves to the card on every step, stays inside, and returns to where it was at the end. Escape leaves the tour and nothing else, also over an open dialog. Progress is written as text. Scrolling is instant when the user prefers reduced motion.",
	},
	tags: ["onboarding", "walkthrough", "coachmark", "spotlight", "guide", "product-tour"],
};
