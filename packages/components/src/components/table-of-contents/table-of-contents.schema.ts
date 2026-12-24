import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const tableOfContentsSchema: ComponentSchemaDefinition = {
	name: "table-of-contents",
	displayName: "Table of Contents",
	description:
		"Navigation of a page's headings, given or found for you, nested by level, with the section being read marked as current.",
	category: "component",
	subcategory: "navigation",
	props: [
		{
			name: "items",
			type: "object",
			required: false,
			description:
				"Headings to list, in order: { id, title, level }[]. Leave out to find them in container.",
		},
		{
			name: "container",
			type: "object",
			required: false,
			description: "Ref to the element whose headings are listed when items is not given.",
		},
		{
			name: "selector",
			type: "string",
			required: false,
			default: "h2, h3",
			description: "CSS selector for the headings to find.",
		},
		{
			name: "scrollContainer",
			type: "object",
			required: false,
			description: "Ref to the element that scrolls the content, when it is not the window.",
		},
		{
			name: "offset",
			type: "number",
			required: false,
			default: 96,
			description: "Pixels from the top at which a section becomes current. Match a sticky header.",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "On this page",
			description: "Visible title, which also names the navigation.",
		},
		{
			name: "onActiveChange",
			type: "function",
			required: false,
			description: "Called when another section becomes current. Signature: (id: string) => void.",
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
			description: "Ref to the nav element. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "muted-foreground", "border", "primary", "ring"],
	examples: [
		{
			title: "Given headings",
			description: "Works with headings known ahead of time, and renders on the server.",
			code: '<TableOfContents\n  items={[\n    { id: "install", title: "Install", level: 2 },\n    { id: "requirements", title: "Requirements", level: 3 },\n    { id: "deploy", title: "Deploy", level: 2 },\n  ]}\n/>',
			composition: ["docs", "navigation"],
		},
		{
			title: "Found in an article",
			description: "Reads h2 and h3 from the article and follows changes.",
			code: 'function Article() {\n  const article = useRef(null);\n  return (\n    <div className="grid grid-cols-[1fr_14rem] gap-8">\n      <article ref={article}>\n        <h2>Install</h2>\n        <h2>Deploy</h2>\n      </article>\n      <TableOfContents container={article} className="sticky top-24 self-start" />\n    </div>\n  );\n}',
			composition: ["docs", "article", "sidebar"],
		},
	],
	ai: {
		whenToUse:
			"Use beside long documents, guides and policies with three or more headings, so readers can see where they are and jump.",
		whenNotToUse:
			"Do not use for navigation between pages (use sidebar), for switching views (use tabs), or for steps in a process (use stepper).",
		commonMistakes: [
			"Forgetting offset or scroll-margin-top with a sticky header, so the heading lands under it",
			"Leaving out scrollContainer when the content scrolls in its own panel",
			"Listing every heading level, which buries the main sections",
		],
		antiPatterns: [
			{
				mistake: "Linking to other pages from it",
				insteadUse: "sidebar",
				why: "Sidebar marks the current page. This component tracks a position within one page.",
			},
			{
				mistake: "Tracking progress through a form",
				insteadUse: "stepper",
				why: "Stepper shows completed and upcoming steps, not scroll position.",
			},
		],
		relatedComponents: ["sidebar", "breadcrumb", "skip-nav", "back-to-top", "scroll-area"],
		accessibilityNotes:
			'A nav landmark named by its visible title, with nested lists for heading levels. The current link has aria-current="location" as well as a border and weight change. Links are plain anchors, so the browser moves the reading position. Headings found without an id are given one.',
	},
	tags: ["toc", "headings", "scroll-spy", "docs", "navigation", "anchor"],
};
