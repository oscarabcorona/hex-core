import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Spoiler. */
export const spoilerSchema: ComponentSchemaDefinition = {
	name: "spoiler",
	displayName: "Spoiler",
	category: "component",
	subcategory: "disclosure",
	description: "Cuts long content to a height with a button to show the rest. Leaves the button out when the content fits, and keeps cut-off controls out of the tab order.",
	props: [
		{
			name: "maxHeight",
			type: "number",
			required: false,
			default: 160,
			description: "Height in pixels while collapsed",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "Controlled expanded state",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "Initial expanded state when uncontrolled",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description: "Called with the next state: (open: boolean) => void",
		},
		{
			name: "showLabel",
			type: "string",
			required: false,
			default: "Show more",
			description: "Text of the button while collapsed",
		},
		{
			name: "hideLabel",
			type: "string",
			required: false,
			default: "Show less",
			description: "Text of the button while expanded",
		},
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "Content that may be too long to show in full",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element. Needs React 19.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra classes, merged with the defaults",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Content that may be too long to show in full",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils", "primitives/button/button"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["primary", "ring"],
	examples: [
		{
			title: "Long description",
			description: "Shows about four lines first",
			code: "<Spoiler maxHeight={96}>\n  <p>\n    The cabin sleeps six and sits at the end of a gravel road, ten minutes from the lake.\n    Firewood, linen and a stocked kitchen are included. Check-in is from 15:00. The key box\n    is to the left of the door, and the code arrives by message on the morning of your stay.\n    Bring warm clothes after September, because the road is not cleared at night.\n  </p>\n</Spoiler>",
			composition: ["content", "card"],
		},
		{
			title: "Controlled with specific labels",
			description: "Labels that say what is hidden",
			code: '<Spoiler\n  open={open}\n  onOpenChange={setOpen}\n  showLabel="Read the full review"\n  hideLabel="Shorten the review"\n>\n  <p>{review.body}</p>\n</Spoiler>',
			composition: ["content", "controlled"],
		},
	],
	ai: {
		whenToUse: "Use when the start of the content is worth showing and the rest is optional: reviews, descriptions, comments of unknown length.",
		whenNotToUse: "Don't use to hide a section completely; use Collapsible. Don't use for several sections with titles; use Accordion. Don't use for text everyone must read, such as terms or warnings.",
		commonMistakes: [
			"Setting maxHeight just below the usual length, so that the button reveals one line",
			"Hiding an error or a price in the cut-off part",
			"Setting a height or overflow on the children; the component measures them",
			"Using several with the same 'Show more' text; name what each one shows",
		],
		antiPatterns: [
			{
				mistake: "Hiding everything until it is asked for",
				insteadUse: "collapsible",
				why: "Spoiler always shows the beginning. Collapsible starts with only its trigger.",
			},
			{
				mistake: "Folding a list of questions and answers",
				insteadUse: "accordion",
				why: "Accordion gives each answer a heading and arrow key support.",
			},
			{
				mistake: "Keeping a long log in a small box",
				insteadUse: "scroll-area",
				why: "Scrolling keeps the page height still. Expanding would push everything down.",
			},
		],
		relatedComponents: ["collapsible", "accordion", "scroll-area", "card"],
		accessibilityNotes: "The button states whether the content is expanded and points to it. Controls in the cut-off part leave the tab order until it is opened, while the ones in view keep working. The cut-off text itself stays available to screen readers. The height change is not animated under reduced motion.",
	},
	tags: ["spoiler", "show-more", "read-more", "truncate", "collapse"],
};
