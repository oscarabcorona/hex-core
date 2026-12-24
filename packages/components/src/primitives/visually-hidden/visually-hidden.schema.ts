import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const visuallyHiddenSchema: ComponentSchemaDefinition = {
	name: "visually-hidden",
	displayName: "Visually Hidden",
	description:
		"Hides text on screen while keeping it available to screen readers, with an option to reveal it on focus. Server-safe.",
	category: "primitive",
	subcategory: "display",
	props: [
		{
			name: "as",
			type: "enum",
			required: false,
			default: "span",
			description: "Element to render. Use div for block-level content such as a heading.",
			enumValues: ["span", "div"],
		},
		{
			name: "focusable",
			type: "boolean",
			required: false,
			default: false,
			description: "Reveal the content while it, or something inside it, has focus.",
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
			description: "Ref to the rendered element. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Text or elements to hide visually.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [],
	examples: [
		{
			title: "Name an icon button",
			description: "The icon is decorative and the hidden text names the control.",
			code: '<Button variant="outline" size="icon">\n  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">\n    <path d="M5 12h14" />\n  </svg>\n  <VisuallyHidden>Remove item</VisuallyHidden>\n</Button>',
			composition: ["button", "icon", "accessibility"],
		},
		{
			title: "Add context to short text",
			description: "Sighted readers get it from the layout, screen readers from the hidden words.",
			code: '<p className="text-sm">\n  3 new<VisuallyHidden> messages in the support inbox</VisuallyHidden>\n</p>',
			composition: ["text", "accessibility"],
		},
		{
			title: "Reveal on focus",
			description: "A hidden link that shows itself to keyboard users.",
			code: '<VisuallyHidden focusable>\n  <a href="#shortcuts">Keyboard shortcuts</a>\n</VisuallyHidden>',
			composition: ["link", "keyboard"],
		},
	],
	ai: {
		whenToUse:
			"Use to give screen readers words that sighted users get from an icon, position or color: names for icon-only controls, table captions, extra context in short links.",
		whenNotToUse:
			"Do not use to hide something from everyone (use the hidden attribute), or for a skip link (use skip-nav). When a control only needs a name, aria-label is shorter.",
		commonMistakes: [
			"Putting a focusable control inside without focusable, so keyboard users land on something they cannot see",
			"Repeating text that is already visible, which is then read twice",
			"Hiding instructions that sighted users need too",
		],
		antiPatterns: [
			{
				mistake: "Building a skip link from hidden text and hand-written focus styles",
				insteadUse: "skip-nav",
				why: "SkipNavLink already reveals itself on focus without moving the layout, and comes with a focusable target.",
			},
			{
				mistake: "Hiding a field label because the design has no room for it",
				insteadUse: "label",
				why: "A visible label helps everyone and gives the field a larger click area.",
			},
		],
		relatedComponents: ["skip-nav", "label", "button"],
		accessibilityNotes:
			"Content stays in the accessibility tree. Mark the icon beside it aria-hidden so the control has one name. Anything focusable inside needs the focusable option, since focus must be visible.",
	},
	tags: ["screen-reader", "sr-only", "accessibility", "hidden", "a11y"],
};
