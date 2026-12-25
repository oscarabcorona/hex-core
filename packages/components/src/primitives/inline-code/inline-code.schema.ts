import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const inlineCodeSchema: ComponentSchemaDefinition = {
	name: "inline-code",
	displayName: "Inline Code",
	description:
		"A short piece of code inside a sentence: a variable, file name or command. Scales with the text around it and wraps when long.",
	category: "primitive",
	subcategory: "content",
	props: [
		{ name: "children", type: "ReactNode", required: true, description: "The code text." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the code element. Needs React 19." },
	],
	variants: [],
	slots: [{ name: "children", description: "The code text.", required: true, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["muted", "foreground"],
	examples: [
		{
			title: "Inside a sentence",
			description: "A command and a file name in running text",
			code: '<p className="text-sm">\n  Run <InlineCode>pnpm build</InlineCode> after editing <InlineCode>tokens.json</InlineCode>.\n</p>',
			composition: ["docs", "content"],
		},
		{
			title: "In a heading",
			description: "The size follows the heading",
			code: '<h3 className="text-xl font-semibold">\n  The <InlineCode>timeout</InlineCode> option\n</h3>',
			composition: ["docs", "heading"],
		},
	],
	ai: {
		whenToUse:
			"Use for a few words of code in running text: identifiers, file names, commands, values and settings.",
		whenNotToUse:
			"Don't use for more than one line or for code the reader will copy (use code-block). Don't use for keys to press (use kbd). Don't use for shell output (use terminal).",
		commonMistakes: [
			"Marking product names or ordinary words as code for emphasis",
			"Putting several lines in it: line breaks collapse into spaces",
			"Adding quotation marks around the code, which readers then type",
		],
		antiPatterns: [
			{ mistake: "Showing a multi-line snippet as inline code", insteadUse: "code-block", why: "Code Block keeps line breaks, highlights the syntax and has a copy button." },
			{ mistake: "Writing a keyboard shortcut as code", insteadUse: "kbd", why: "Kbd uses the element for keyboard input and reads symbols such as ⌘ by name." },
		],
		relatedComponents: ["code-block", "kbd", "typography", "terminal"],
		accessibilityNotes:
			"Uses the native code element. Screen readers read the text but usually don't say it is code, so the sentence should make that clear. The text uses the full foreground color on a muted background, which passes 4.5:1 in light and dark.",
	},
	tags: ["code", "inline", "monospace", "snippet", "docs"],
};
