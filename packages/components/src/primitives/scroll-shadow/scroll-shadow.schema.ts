import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const scrollShadowSchema: ComponentSchemaDefinition = {
	name: "scroll-shadow",
	displayName: "Scroll Shadow",
	description:
		"Scroll area that fades its edges only where more content is waiting, vertically or horizontally, and is scrollable by keyboard.",
	category: "primitive",
	subcategory: "layout",
	props: [
		{
			name: "orientation",
			type: "enum",
			required: false,
			default: "vertical",
			description: "Direction the content scrolls in.",
			enumValues: ["vertical", "horizontal", "both"],
		},
		{
			name: "size",
			type: "number",
			required: false,
			default: 24,
			description: "Length of the fade in pixels.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Name of the scroll region. Required for a good keyboard experience.",
		},
		{
			name: "viewportRef",
			type: "object",
			required: false,
			description: "Ref to the scrolling element, for reading or setting its position.",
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
			description: "Ref to the outer element. Needs React 19.",
		},
	],
	variants: [
		{
			name: "orientation",
			description: "Direction the content scrolls in.",
			values: [
				{
					value: "vertical",
					description: "Scrolls up and down.",
					useWhen: "a list or text is taller than its card",
				},
				{
					value: "horizontal",
					description: "Scrolls sideways.",
					useWhen: "a row of chips, tabs or cards is wider than the page",
				},
				{
					value: "both",
					description: "Scrolls in both directions.",
					useWhen: "a wide table also has many rows",
				},
			],
			default: "vertical",
		},
	],
	slots: [
		{
			name: "children",
			description: "Content to scroll.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["ring"],
	examples: [
		{
			title: "List in a card",
			description: "Limit the height with a class and name the region.",
			code: '<ScrollShadow aria-label="Releases" className="h-32 w-64">\n  <ul className="text-sm">\n    <li className="py-2">Release 2.6</li>\n    <li className="py-2">Release 2.5</li>\n    <li className="py-2">Release 2.4</li>\n    <li className="py-2">Release 2.3</li>\n    <li className="py-2">Release 2.2</li>\n  </ul>\n</ScrollShadow>',
			composition: ["list", "card", "scroll"],
		},
		{
			title: "Horizontal chips",
			description: "The end fades until the last chip is reached.",
			code: '<ScrollShadow orientation="horizontal" size={40} aria-label="Months" className="w-64">\n  <div className="flex gap-2 pb-2">\n    <Badge>January</Badge>\n    <Badge>February</Badge>\n    <Badge>March</Badge>\n    <Badge>April</Badge>\n    <Badge>May</Badge>\n  </div>\n</ScrollShadow>',
			composition: ["badge", "scroll", "horizontal"],
		},
	],
	ai: {
		whenToUse:
			"Use for a bounded list, text or row where users might not notice that more content is off screen, especially where the system hides scrollbars.",
		whenNotToUse:
			"Do not use for whole-page scrolling, for styled scrollbars (use scroll-area), or for very long data (use data-table with pagination).",
		commonMistakes: [
			"Not limiting the height or width, so nothing scrolls and nothing fades",
			"Leaving out aria-label, so keyboard users land on an unnamed area",
			"Using horizontal scrolling for content that could simply wrap",
		],
		antiPatterns: [
			{
				mistake: "Wrapping it around a scroll-area to get both effects",
				insteadUse: "scroll-area",
				why: "Two nested scrollers fight over the wheel and the keyboard. Pick custom scrollbars or fades.",
			},
			{
				mistake: "Scrolling through a very large table",
				insteadUse: "data-table",
				why: "Data table adds sorting and pagination, so users do not have to scroll to find a row.",
			},
		],
		relatedComponents: ["scroll-area", "card", "data-table"],
		accessibilityNotes:
			"The area becomes a tab stop only while it overflows, so arrow keys, Page Up and Page Down scroll it. With aria-label or aria-labelledby it is a named region. The fade is visual only and never hides content from assistive technology.",
	},
	tags: ["scroll", "fade", "overflow", "mask", "horizontal-scroll"],
};
