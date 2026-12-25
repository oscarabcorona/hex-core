import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const watermarkSchema: ComponentSchemaDefinition = {
	name: "watermark",
	displayName: "Watermark",
	description:
		"Repeats text over or behind content, such as Draft or a reader's email. Decorative and click-through. It is not a security control: anyone can remove it.",
	category: "component",
	subcategory: "display",
	props: [
		{ name: "text", type: "string", required: true, description: "Text to repeat. An array of strings makes one line per entry." },
		{ name: "placement", type: "enum", required: false, default: "over", description: "Draw the text over or behind the content.", enumValues: ["over", "behind"] },
		{ name: "intensity", type: "enum", required: false, default: "medium", description: "How visible the text is.", enumValues: ["subtle", "medium", "strong"] },
		{ name: "rotate", type: "number", required: false, default: -22, description: "Angle in degrees." },
		{ name: "gap", type: "number", required: false, default: 64, description: "Space between repeats in pixels." },
		{ name: "fontSize", type: "number", required: false, default: 16, description: "Text size in pixels." },
		{ name: "children", type: "ReactNode", required: false, description: "The content to mark." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes for the wrapper." },
		{ name: "ref", type: "object", required: false, description: "Ref to the wrapper. Needs React 19." },
	],
	variants: [
		{
			name: "placement",
			description: "Which side of the content the text is on.",
			values: [
				{ value: "over", description: "Drawn on top of the content.", useWhen: "content has its own background, such as images and cards" },
				{ value: "behind", description: "Drawn under the content.", useWhen: "text on a transparent background that must stay easy to read" },
			],
			default: "over",
		},
		{
			name: "intensity",
			description: "How visible the text is.",
			values: [
				{ value: "subtle", description: "6% of the text color.", useWhen: "long documents people read for a while" },
				{ value: "medium", description: "12% of the text color.", useWhen: "most previews and drafts" },
				{ value: "strong", description: "20% of the text color.", useWhen: "samples that must not pass for the final version" },
			],
			default: "medium",
		},
	],
	slots: [{ name: "children", description: "The content to mark.", required: false, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground"],
	examples: [
		{
			title: "Draft document",
			description: "The state is also written in the content",
			code: '<Watermark text="Draft" className="rounded-md border">\n  <div className="grid gap-2 p-6">\n    <h3 className="text-lg font-semibold">Service agreement (draft)</h3>\n    <p className="text-sm">This version has not been approved. Terms may change before it is signed.</p>\n    <p className="text-sm">Send comments to the legal team by Friday.</p>\n  </div>\n</Watermark>',
			composition: ["document", "preview"],
		},
		{
			title: "Reader's details",
			description: "Two lines behind the text",
			code: '<Watermark text={["ana@example.com", "2026-03-04"]} placement="behind" intensity="subtle">\n  <div className="p-6">\n    <p className="text-sm">Quarterly results are confidential until they are published on 12 March.</p>\n  </div>\n</Watermark>',
			composition: ["document", "confidential"],
		},
	],
	ai: {
		whenToUse:
			"Use to mark drafts, samples and previews, or to discourage sharing screenshots of internal pages by showing who opened them.",
		whenNotToUse:
			"Don't use it to protect content. It is not a security control: it can be removed with the browser's tools, and the unmarked content is already on the user's device. Mark files on the server and limit access instead. Don't use for a state people must notice (use alert or badge).",
		commonMistakes: [
			"Treating it as protection for paid or secret content",
			"Saying Draft only in the watermark, which screen reader users never hear",
			"Drawing it behind content that has its own background, so it can't be seen",
			"A Content-Security-Policy without data: in img-src, which stops the text from being drawn",
		],
		antiPatterns: [
			{ mistake: "Relying on a watermark to say that a page is a draft", insteadUse: "badge", why: "The repeated text is faint and hidden from assistive tech; a badge states it plainly." },
			{ mistake: "Repeating a warning across the page", insteadUse: "alert", why: "An alert is readable, announced and can say what to do." },
		],
		relatedComponents: ["badge", "alert", "card"],
		accessibilityNotes:
			"The text is an image layer hidden from assistive tech, so any meaning must also be in the content. The layer ignores the pointer, so links and text selection underneath keep working. Drawn on top, it lowers contrast a little: keep body text in the full foreground color and prefer the subtle strength for long reading.",
	},
	tags: ["watermark", "draft", "confidential", "overlay", "preview", "sample"],
};
