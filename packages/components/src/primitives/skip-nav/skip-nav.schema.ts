import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const skipNavSchema: ComponentSchemaDefinition = {
	name: "skip-nav",
	displayName: "Skip Nav",
	description:
		"Skip link that appears on focus, plus the target it jumps to, so keyboard users can pass repeated navigation. Server-safe.",
	category: "primitive",
	subcategory: "navigation",
	props: [
		{
			name: "targetId",
			type: "string",
			required: false,
			default: "skip-nav-target",
			description: "On SkipNavLink: id of the element to jump to. Must match the target.",
		},
		{
			name: "id",
			type: "string",
			required: false,
			default: "skip-nav-target",
			description: "On SkipNavTarget: id the link points to.",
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
			description: "Ref to the link or the target element. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description:
				'On SkipNavLink: link text, "Skip to main content" by default. On SkipNavTarget: the main content, or nothing.',
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "border", "accent", "accent-foreground", "ring"],
	examples: [
		{
			title: "Page layout",
			description: "The link comes first and the target wraps the main content.",
			code: '<>\n  <SkipNavLink />\n  <header>\n    <nav aria-label="Main">\n      <a href="/products">Products</a>\n    </nav>\n  </header>\n  <SkipNavTarget>\n    <main>Order history</main>\n  </SkipNavTarget>\n</>',
			composition: ["layout", "navigation", "accessibility"],
		},
		{
			title: "Skip to results",
			description: "A custom id and text for a page with long filters.",
			code: '<>\n  <SkipNavLink targetId="results">Skip to results</SkipNavLink>\n  <SkipNavTarget id="results">24 results</SkipNavTarget>\n</>',
			composition: ["search", "navigation"],
		},
	],
	ai: {
		whenToUse:
			"Use once per page layout when navigation or filters come before the main content. Put SkipNavLink first in the body and SkipNavTarget at the start of the content.",
		whenNotToUse:
			"Do not use for links between sections that everyone should see (use table-of-contents), or to hide text that is not a link (use visually-hidden).",
		commonMistakes: [
			"Rendering the link after the navigation it should skip",
			"Changing targetId without giving SkipNavTarget the same id, so the link goes nowhere",
			"Placing the link inside an element with overflow hidden or a transform, which can clip or misplace it",
		],
		antiPatterns: [
			{
				mistake: "Listing every page section as a skip link",
				insteadUse: "table-of-contents",
				why: "One or two skip links are quick to pass. A full list belongs in a visible navigation.",
			},
			{
				mistake: "Hiding the link with plain sr-only text",
				insteadUse: "visually-hidden",
				why: "Hidden text stays hidden when focused unless focusable is set, so sighted keyboard users would lose track of focus.",
			},
		],
		relatedComponents: ["visually-hidden", "table-of-contents", "navigation-menu", "app-shell"],
		accessibilityNotes:
			"The link is always in the tab order and slides in on focus. The target has tabindex -1: it accepts focus from the link without being a tab stop, so the next Tab goes to the first control in the content.",
	},
	tags: ["skip-link", "accessibility", "keyboard", "navigation", "landmark"],
};
