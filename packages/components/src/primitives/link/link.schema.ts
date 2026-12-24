import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const linkSchema: ComponentSchemaDefinition = {
	name: "link",
	displayName: "Link",
	description:
		"A styled text link with an external variant that shows an icon and says it opens in a new tab. Drops unsafe URL schemes, and can style the link of any router.",
	category: "primitive",
	subcategory: "navigation",
	props: [
		{ name: "href", type: "string", required: false, description: "Destination. http, https, mailto and relative URLs are kept; other schemes such as javascript: are dropped." },
		{ name: "external", type: "boolean", required: false, default: false, description: "Open in a new tab, with an icon, a spoken notice and rel=\"noopener noreferrer\"." },
		{ name: "newTabLabel", type: "string", required: false, default: "(opens in new tab)", description: "Notice read after the text when the link opens a new tab. Set it for other languages." },
		{ name: "asChild", type: "boolean", required: false, default: false, description: "Style the single child element instead of rendering an anchor. Use it with your router's link." },
		{ name: "variant", type: "enum", required: false, default: "default", description: "Visual style.", enumValues: ["default", "subtle", "muted"] },
		{ name: "children", type: "ReactNode", required: true, description: "Link text, or the router link when asChild is set." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the anchor. Needs React 19." },
	],
	variants: [
		{
			name: "variant",
			description: "How much the link stands out from the text around it.",
			values: [
				{ value: "default", description: "Primary color with an underline.", useWhen: "a link inside a sentence or paragraph" },
				{ value: "subtle", description: "Inherits the text color; underlined on hover.", useWhen: "a title or nav entry whose position already shows it is a link" },
				{ value: "muted", description: "Quiet color with an underline.", useWhen: "footers, captions and legal text" },
			],
			default: "default",
		},
	],
	slots: [{ name: "children", description: "Link text, or one router link element with asChild.", required: true, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/safe-url", "lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["primary", "muted-foreground", "foreground", "ring"],
	examples: [
		{
			title: "Inside a sentence",
			description: "An underlined link in running text",
			code: '<p className="text-sm">\n  Read the <Link href="/docs/install">installation guide</Link> first.\n</p>',
			composition: ["content", "navigation"],
		},
		{
			title: "External link",
			description: "Opens a new tab and says so",
			code: '<Link href="https://www.w3.org/WAI/" external>\n  Accessibility guidelines\n</Link>',
			composition: ["external", "reference"],
		},
		{
			title: "Router link",
			description: "The same style on an anchor you supply, such as your router's link",
			code: '<Link variant="subtle" asChild>\n  <a href="/settings">Settings</a>\n</Link>',
			composition: ["router", "navigation"],
		},
	],
	ai: {
		whenToUse:
			"Use for text that takes the user to another page, section or site. Turn on the external behavior when the destination opens in a new tab.",
		whenNotToUse:
			"Don't use for actions such as save, delete or open a dialog (use button). Don't use for site-wide menus (use navigation-menu) or a trail of parent pages (use breadcrumb). Don't use for the numbered source marks in an AI answer (use inline-citation).",
		commonMistakes: [
			"Link text such as \"click here\" that says nothing out of context",
			"Leaving out the destination and handling the click in script, which breaks keyboard use and opening in a new tab",
			"Using the subtle style inside a paragraph, where only color would separate the link from the text",
			"Expecting tel: or custom app schemes to work: only http, https, mailto and relative URLs pass the check",
			"Router links that take their destination as `to` are not checked: pass untrusted URLs through safeUrl yourself",
		],
		antiPatterns: [
			{ mistake: "Styling a link to submit a form or change data", insteadUse: "button", why: "Links are followed by crawlers, prefetchers and middle clicks; an action needs a button." },
			{ mistake: "Building a parent-page trail from separate links and slashes", insteadUse: "breadcrumb", why: "Breadcrumb adds the nav landmark, list structure and current-page state." },
		],
		relatedComponents: ["button", "breadcrumb", "navigation-menu", "typography"],
		accessibilityNotes:
			"A native anchor, so Enter follows it and it appears in the screen reader's list of links. A new-tab link adds hidden text after its name, and the icon is hidden from assistive tech. The default and muted styles are underlined so links don't depend on color. An unsafe URL leaves the text in place without a destination, so it is no longer focusable.",
	},
	tags: ["link", "anchor", "url", "external", "navigation", "href"],
};
