import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const backToTopSchema: ComponentSchemaDefinition = {
	name: "back-to-top",
	displayName: "Back to Top",
	description:
		"Button that appears after scrolling and returns to the top of the page or a container, honoring reduced motion and moving focus along.",
	category: "component",
	subcategory: "navigation",
	props: [
		{
			name: "container",
			type: "object",
			required: false,
			description: "Ref to the scrolling element. Defaults to the window.",
		},
		{
			name: "threshold",
			type: "number",
			required: false,
			default: 300,
			description: "Pixels scrolled before the button appears.",
		},
		{
			name: "focusTarget",
			type: "object",
			required: false,
			description:
				"Ref to the element that gets focus after the jump. Defaults to the container, or the page body.",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Back to top",
			description: "Accessible name of the icon button.",
		},
		{
			name: "onClick",
			type: "function",
			required: false,
			description:
				"Runs before the jump. Call event.preventDefault() to cancel it. Signature: (event) => void.",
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
			description: "Ref to the button. Null while it is hidden. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Text or content to show instead of the arrow icon.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "input", "accent", "accent-foreground", "ring"],
	examples: [
		{
			title: "Whole page",
			description: "Place it once in the layout.",
			code: "<BackToTop />",
			composition: ["page", "scroll"],
		},
		{
			title: "Inside a panel",
			description: "The wrapper is positioned, so the button sits in the panel corner.",
			code: 'function Changelog() {\n  const panel = useRef(null);\n  return (\n    <div className="relative">\n      <div ref={panel} tabIndex={0} role="region" aria-label="Changelog" className="h-64 overflow-y-auto">\n        <div className="h-[1200px] p-4">Release notes</div>\n      </div>\n      <BackToTop container={panel} threshold={100} />\n    </div>\n  );\n}',
			composition: ["panel", "scroll"],
		},
		{
			title: "Focus the page title",
			description: "Screen readers announce the heading after the jump.",
			code: "<BackToTop focusTarget={titleRef} threshold={800} />",
			composition: ["page", "accessibility"],
		},
	],
	ai: {
		whenToUse:
			"Use on long pages or panels, such as articles, feeds and search results, where the navigation or filters are at the top.",
		whenNotToUse:
			"Do not use on short pages, when a sticky header already keeps navigation in reach, or to jump between sections (use table-of-contents).",
		commonMistakes: [
			"Using container without a positioned wrapper around it, so the button lands in the wrong corner",
			"Setting a small threshold, so it covers content almost at once",
			"Stacking it on top of a floating action button in the same corner",
		],
		antiPatterns: [
			{
				mistake: "Offering only a way to the top of a long document",
				insteadUse: "table-of-contents",
				why: "Readers usually want another section, not the start.",
			},
			{
				mistake: "Adding it to a list that could be split into pages",
				insteadUse: "pagination",
				why: "Pages give each part of the list a position users can return to.",
			},
		],
		relatedComponents: ["table-of-contents", "floating-action-button", "pagination", "scroll-area"],
		accessibilityNotes:
			"The icon button has an accessible name. After a jump, focus moves to the container, focusTarget or page body, since the button disappears. Scrolling is instant when the user prefers reduced motion.",
	},
	tags: ["scroll-to-top", "navigation", "long-page", "reduced-motion"],
};
