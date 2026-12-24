import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const blockquoteSchema: ComponentSchemaDefinition = {
	name: "blockquote",
	displayName: "Blockquote",
	description:
		"A quotation with an optional speaker and linked source, marked up as a figure so the caption is never read as part of the quote.",
	category: "primitive",
	subcategory: "content",
	props: [
		{ name: "attribution", type: "ReactNode", required: false, description: "Who said it: a person or an organization." },
		{ name: "source", type: "ReactNode", required: false, description: "Title of the work quoted. Rendered in a cite element." },
		{ name: "cite", type: "string", required: false, description: "URL the quote came from. Links the source when both are given; unsafe schemes are dropped." },
		{ name: "variant", type: "enum", required: false, default: "default", description: "Visual style.", enumValues: ["default", "pull"] },
		{ name: "children", type: "ReactNode", required: true, description: "The quoted words." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes for the figure." },
		{ name: "ref", type: "object", required: false, description: "Ref to the figure element. Needs React 19." },
	],
	variants: [
		{
			name: "variant",
			description: "How the quote sits in the page.",
			values: [
				{ value: "default", description: "Body size with a line at the start edge.", useWhen: "quoting a source inside an article or a reply" },
				{ value: "pull", description: "Large and centered, without a line.", useWhen: "one short sentence that should catch the eye" },
			],
			default: "default",
		},
	],
	slots: [
		{ name: "children", description: "The quoted words.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "attribution", description: "Speaker shown in the caption.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "source", description: "Title of the work shown in the caption.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/safe-url", "lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground", "muted-foreground", "border", "ring"],
	examples: [
		{
			title: "With a linked source",
			description: "Speaker and work in the caption",
			code: '<Blockquote\n  attribution="Tim Berners-Lee"\n  source="Press release for the Web Accessibility Initiative"\n  cite="https://www.w3.org/Press/IPO-announce"\n>\n  <p>The power of the Web is in its universality.</p>\n</Blockquote>',
			composition: ["article", "citation"],
		},
		{
			title: "Pull quote",
			description: "One sentence, large and centered",
			code: '<Blockquote variant="pull" attribution="Support team, internal review">\n  <p>Most tickets were about one missing sentence.</p>\n</Blockquote>',
			composition: ["article", "marketing"],
		},
	],
	ai: {
		whenToUse:
			"Use for words taken from someone else: a passage from a book, a line from an interview, or the message being replied to. Name the speaker and the source whenever they are known.",
		whenNotToUse:
			"Don't use for a customer quote with a photo and company (use marketing-testimonial). Don't use for tips or warnings (use alert). Don't use for the numbered sources of an AI answer (use inline-citation).",
		commonMistakes: [
			"Writing the speaker's name inside the quote instead of in the caption",
			"Using a quote only for its indented look, on words that are not quoted",
			"Putting the person's name as the source: the source is the title of the work",
		],
		antiPatterns: [
			{ mistake: "Using a quote as a callout for a note or warning", insteadUse: "alert", why: "Screen readers announce a quotation, which misleads; Alert says what kind of message it is." },
			{ mistake: "Adding a photo, logo and rating around a quote by hand", insteadUse: "marketing-testimonial", why: "The testimonial block already lays out those parts responsively." },
		],
		relatedComponents: ["typography", "marketing-testimonial", "inline-citation", "alert"],
		accessibilityNotes:
			"Renders a figure with a blockquote and a figcaption, so the caption is linked to the quote but not part of it. The title of the work is in a cite element. The cite attribute is not shown or read by browsers, which is why the source is also a visible link.",
	},
	tags: ["blockquote", "quote", "cite", "citation", "pull-quote"],
};
