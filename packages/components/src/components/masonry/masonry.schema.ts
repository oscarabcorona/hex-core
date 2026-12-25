import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Masonry. */
export const masonrySchema: ComponentSchemaDefinition = {
	name: "masonry",
	displayName: "Masonry",
	category: "component",
	subcategory: "layout",
	description: "Packs items of different heights into responsive columns with CSS alone. Items run down each column, so what is seen, read aloud and reached with Tab agrees.",
	props: [
		{
			name: "columns",
			type: "object",
			required: false,
			default: {
				base: 1,
				sm: 2,
				lg: 3,
			},
			description: "One count from 1 to 6, or counts by breakpoint: { base, sm, md, lg, xl }",
		},
		{
			name: "gap",
			type: "enum",
			required: false,
			default: "md",
			enumValues: ["sm", "md", "lg"],
			description: "Space between items, both ways",
		},
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "MasonryItem elements",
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
	variants: [
		{
			name: "gap",
			description: "Space between items, both ways",
			default: "md",
			values: [
				{
					value: "sm",
					description: "0.5rem",
					useWhen: "items are images that read as one set",
				},
				{
					value: "md",
					description: "1rem",
					useWhen: "items are cards of text",
				},
				{
					value: "lg",
					description: "1.5rem",
					useWhen: "the page is spacious and the items are large",
				},
			],
		},
	],
	slots: [
		{
			name: "children",
			description: "MasonryItem elements, each kept whole within its column",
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
			title: "Notes",
			description: "Cards of different lengths",
			code: '<Masonry columns={{ base: 1, sm: 2, lg: 3 }} aria-label="Notes">\n  <MasonryItem>\n    <p className="rounded-md border p-4 text-sm">Agree on the scope.</p>\n  </MasonryItem>\n  <MasonryItem>\n    <p className="rounded-md border p-4 text-sm">\n      Talk to five customers who left. Ask what they tried next, and what would bring them back.\n    </p>\n  </MasonryItem>\n  <MasonryItem>\n    <p className="rounded-md border p-4 text-sm">Shorten the signup page.</p>\n  </MasonryItem>\n</Masonry>',
			composition: ["card", "list"],
		},
		{
			title: "Fixed columns with a small gap",
			description: "Two columns on every screen",
			code: '<Masonry columns={2} gap="sm">\n  <MasonryItem><div className="h-32 rounded-md bg-muted" /></MasonryItem>\n  <MasonryItem><div className="h-20 rounded-md bg-muted" /></MasonryItem>\n  <MasonryItem><div className="h-24 rounded-md bg-muted" /></MasonryItem>\n</Masonry>',
			composition: ["gallery"],
		},
	],
	ai: {
		whenToUse: "Use for a set of items with different heights and no strict order: notes, quotes, photos in their own proportions.",
		whenNotToUse: "Don't use when the order matters from left to right, such as search results or newest first; use Grid. Don't use for items of equal height; Grid is simpler. Don't use with loading on scroll, because new items move the old ones between columns.",
		commonMistakes: [
			"Expecting the second item to sit beside the first; items run down a column before the next one starts",
			"Adding a margin to the items; the gap already covers it and the columns become uneven",
			"Leaving images without a width and height; the columns move as they load",
			"Asking for more columns than there are items, which leaves empty space at the end",
		],
		antiPatterns: [
			{
				mistake: "Laying out ranked results in masonry",
				insteadUse: "grid",
				why: "Grid runs across the row, so the best results share the top line.",
			},
			{
				mistake: "Building a photo viewer from masonry alone",
				insteadUse: "lightbox",
				why: "Masonry only places the pictures. Lightbox opens them at full size with paging.",
			},
		],
		relatedComponents: ["grid", "lightbox", "card", "stack"],
		accessibilityNotes: "A list, so screen readers announce how many items there are. The visual order down each column is the document order, so reading and focus never jump between columns. It keeps the list role in Safari, which drops it from lists without bullets.",
	},
	tags: ["masonry", "layout", "columns", "gallery", "grid"],
};
