import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const typographySchema: ComponentSchemaDefinition = {
	name: "typography",
	displayName: "Typography",
	description:
		"Text styles on one type scale: Heading with the outline level separate from the visual size, body Text, Lead and Muted presets, and a Prose wrapper that styles long rich content.",
	category: "primitive",
	subcategory: "content",
	props: [
		{ name: "level", type: "number", required: false, default: 2, description: "Heading only. Outline level from 1 to 6; picks the h1 to h6 element.", constraints: { min: 1, max: 6 } },
		{ name: "size", type: "enum", required: false, description: "Visual size. Heading takes xs to 2xl and defaults to the usual size for its level; Text takes xs to xl; Prose takes sm to lg.", enumValues: ["xs", "sm", "md", "lg", "xl", "2xl"] },
		{ name: "tone", type: "enum", required: false, default: "default", description: "Text only. Color of the copy.", enumValues: ["default", "muted", "destructive"] },
		{ name: "weight", type: "enum", required: false, default: "normal", description: "Text, Lead and Muted. Font weight.", enumValues: ["normal", "medium", "semibold"] },
		{ name: "as", type: "enum", required: false, default: "p", description: "Text, Lead and Muted. Element to render; use span inside other text.", enumValues: ["p", "span", "div", "strong", "em", "small"] },
		{ name: "children", type: "ReactNode", required: false, description: "The text or rich content." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the rendered element. Needs React 19." },
	],
	variants: [
		{
			name: "size",
			description: "Step on the type scale. Not every part offers every step.",
			values: [
				{ value: "xs", description: "12px text, or a 16px heading.", useWhen: "fine print, or the title of a dense panel" },
				{ value: "sm", description: "14px text, or an 18px heading.", useWhen: "secondary copy, or a card title" },
				{ value: "md", description: "16px text, or a 20px heading.", useWhen: "default body copy, or a subsection title" },
				{ value: "lg", description: "18px text, or a 24px heading.", useWhen: "roomy article copy, or a section title" },
				{ value: "xl", description: "20px text, or a 30px heading.", useWhen: "an introduction, or a major section title" },
				{ value: "2xl", description: "36px heading.", useWhen: "the one title of the page" },
			],
			default: "md",
		},
		{
			name: "tone",
			description: "Color of body text.",
			values: [
				{ value: "default", description: "Foreground color.", useWhen: "anything the reader must read" },
				{ value: "muted", description: "Quieter foreground that still passes contrast.", useWhen: "captions, hints and metadata" },
				{ value: "destructive", description: "Destructive color.", useWhen: "a consequence that cannot be undone, stated in words" },
			],
			default: "default",
		},
		{
			name: "weight",
			description: "Font weight of body text.",
			values: [
				{ value: "normal", description: "Regular weight.", useWhen: "running copy" },
				{ value: "medium", description: "Medium weight.", useWhen: "a name or label inside a row of copy" },
				{ value: "semibold", description: "Semibold weight.", useWhen: "a short phrase that must stand out without being a heading" },
			],
			default: "normal",
		},
	],
	slots: [{ name: "children", description: "Text for Heading, Text, Lead and Muted; rich markup for Prose.", required: false, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground", "muted-foreground", "destructive", "primary", "border", "muted"],
	examples: [
		{
			title: "Page introduction",
			description: "A page title, its lead paragraph and body copy",
			code: '<div className="grid gap-4">\n  <Heading level={1}>Backups</Heading>\n  <Lead>Every project is saved once an hour and kept for thirty days.</Lead>\n  <Text>Restoring replaces the current files. Export a copy first if you may need them.</Text>\n  <Muted>Last updated 4 March 2026</Muted>\n</div>',
			composition: ["page-header", "content"],
		},
		{
			title: "Small heading, correct level",
			description: "An h2 for the page outline that looks like a card title",
			code: '<div className="grid gap-1">\n  <Heading level={2} size="sm">Billing</Heading>\n  <Text size="sm" tone="muted">Invoices are sent on the first of the month.</Text>\n</div>',
			composition: ["card", "settings"],
		},
		{
			title: "Rich content",
			description: "Bare markup styled from one wrapper",
			code: '<Prose>\n  <h2>Before you start</h2>\n  <p>You need an account and a <a href="/docs/keys">project key</a>.</p>\n  <ul>\n    <li>Install the package</li>\n    <li>Set the <code>API_KEY</code> variable</li>\n  </ul>\n  <blockquote>Keys are shown once. Store them safely.</blockquote>\n</Prose>',
			composition: ["article", "markdown", "cms"],
		},
	],
	ai: {
		whenToUse:
			"Use for page and section titles, body copy, introductions and captions, so sizes and colors come from one scale. Use the Prose wrapper for a block of markup you don't author element by element, such as CMS output.",
		whenNotToUse:
			"Don't use Prose for streamed model output or raw Markdown strings (use markdown). Don't use Text for form field names (use label). Don't use a heading only to make text big.",
		commonMistakes: [
			"Choosing a heading level for its size: pick the level the outline needs, then set the size",
			"Skipping levels, such as an h4 directly under an h2",
			"Putting untrusted HTML in Prose without sanitizing it: Prose only styles",
			"Expecting Prose to restyle elements that already have a class: those are left alone on purpose",
		],
		antiPatterns: [
			{ mistake: "Parsing Markdown by hand and wrapping the result in Prose", insteadUse: "markdown", why: "Markdown parses, sanitizes and handles partial input while text is streaming." },
			{ mistake: "Using muted Text as the visible name of an input", insteadUse: "label", why: "Only a real label is announced with the field and moves focus to it when clicked." },
		],
		relatedComponents: ["markdown", "label", "inline-code", "blockquote", "link"],
		accessibilityNotes:
			"Headings are real h1 to h6 elements, so screen reader users can move between them; keep one h1 per page and don't skip levels. Muted and destructive text keep at least 4.5:1 contrast on the page background. Destructive color alone carries no meaning, so say the consequence in words.",
	},
	tags: ["typography", "heading", "text", "title", "paragraph", "lead", "prose", "article"],
};
