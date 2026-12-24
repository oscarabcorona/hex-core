import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const portalSchema: ComponentSchemaDefinition = {
	name: "portal",
	displayName: "Portal",
	description:
		"Renders children into the page body, or a container you choose, after mount. Escapes clipping and stacking without hydration mismatches.",
	category: "primitive",
	subcategory: "layout",
	props: [
		{
			name: "container",
			type: "object",
			required: false,
			description:
				"Element, or ref to an element, to render into. Defaults to document.body. null renders nothing until an element is given.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Render the children in place instead of moving them.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Content to render in the container.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: [],
		internal: [],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [],
	examples: [
		{
			title: "Escape a clipped card",
			description: "The badge renders in the body, so overflow hidden does not cut it off.",
			code: '<div className="overflow-hidden">\n  <Portal>\n    <div className="fixed bottom-4 end-4 rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">\n      Draft saved\n    </div>\n  </Portal>\n</div>',
			composition: ["overlay", "layout"],
		},
		{
			title: "Render into your own element",
			description: "Pass a ref and the content follows it.",
			code: "function Workspace() {\n  const slot = useRef(null);\n  return (\n    <>\n      <div ref={slot} />\n      <Portal container={slot}>\n        <p>Shown in the slot above</p>\n      </Portal>\n    </>\n  );\n}",
			composition: ["layout", "slot"],
		},
	],
	ai: {
		whenToUse:
			"Use when your own floating element is clipped by overflow or trapped under another stacking context, or must land in a slot elsewhere in the page.",
		whenNotToUse:
			"Do not use around dialog, popover, tooltip or dropdown-menu: they already portal themselves. Do not use for content that search engines or no-script users need, since the server renders nothing.",
		commonMistakes: [
			"Expecting the children in server HTML: they only appear after mount",
			"Expecting inherited CSS such as dir, font size or a scoped theme class: the container decides those",
			"Portaling an interactive layer without managing focus, so Tab reaches it last",
		],
		antiPatterns: [
			{
				mistake: "Building a modal from a portal and a fixed div",
				insteadUse: "dialog",
				why: "Dialog adds the role, focus trap, Escape and focus return that a bare portal lacks.",
			},
			{
				mistake: "Portaling a small floating hint",
				insteadUse: "tooltip",
				why: "Tooltip positions itself, portals, and links the text to its trigger.",
			},
		],
		relatedComponents: ["dialog", "popover", "tooltip", "focus-trap"],
		accessibilityNotes:
			"React events and context follow the React tree, but tab order and reading order follow the DOM. Move focus into interactive portaled content yourself, or use a component that does.",
	},
	tags: ["portal", "teleport", "overlay", "stacking-context", "ssr"],
};
