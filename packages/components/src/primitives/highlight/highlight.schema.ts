import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const highlightSchema: ComponentSchemaDefinition = {
	name: "highlight",
	displayName: "Highlight",
	description:
		"Marks every occurrence of one or more search terms in a piece of text. Ignores case by default and treats terms as literal text, so symbols are safe.",
	category: "primitive",
	subcategory: "content",
	props: [
		{ name: "children", type: "string", required: true, description: "The plain text to search in." },
		{ name: "query", type: "string", required: true, description: "Term to mark, or an array of terms. Blank terms are ignored." },
		{ name: "caseSensitive", type: "boolean", required: false, default: false, description: "Match letter case exactly." },
		{ name: "markClassName", type: "string", required: false, description: "Additional CSS classes for each mark." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes for the wrapping span." },
		{ name: "ref", type: "object", required: false, description: "Ref to the wrapping span. Needs React 19." },
	],
	variants: [],
	slots: [],
	dependencies: { npm: ["clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["chart-4", "primary", "foreground"],
	examples: [
		{
			title: "Search result",
			description: "One term, found in any letter case",
			code: '<Highlight query="invoice">Invoice 204 replaces the invoice sent in March.</Highlight>',
			composition: ["search", "results"],
		},
		{
			title: "Several terms",
			description: "Terms with symbols are matched as written",
			code: '<Highlight query={["C++", "(beta)"]}>C++ support (beta) is available on every plan.</Highlight>',
			composition: ["search", "filter"],
		},
	],
	ai: {
		whenToUse:
			"Use in search results, filtered lists and command menus to show why each row matched. Works on plain text with one term or many.",
		whenNotToUse:
			"Don't use to emphasize words the author chose (use a strong element). Don't use for status or category labels (use badge). Don't use on formatted text, since it takes a plain string only.",
		commonMistakes: [
			"Escaping the terms first: they are already matched as literal text, so the backslashes would be searched for",
			"Passing a phrase to mark each of its words: a phrase is one term, so pass the words as a list",
			"Highlighting one-letter terms, which marks most of the text",
		],
		antiPatterns: [
			{ mistake: "Marking a whole status word to give it a background color", insteadUse: "badge", why: "The mark element means relevant to the current search, not a label." },
			{ mistake: "Filtering a list by hand with an input above highlighted rows", insteadUse: "command", why: "Command adds the keyboard movement, selection and announcements a filtered list needs." },
		],
		relatedComponents: ["command", "combobox", "data-table", "typography"],
		accessibilityNotes:
			"Matches are native mark elements. Most screen readers do not announce them by default, so state the number of results in text as well. The text color stays the page foreground over a tinted background, which keeps contrast above 4.5:1 in light and dark. High contrast modes keep the browser's own mark color.",
	},
	tags: ["highlight", "mark", "search", "match", "filter"],
};
