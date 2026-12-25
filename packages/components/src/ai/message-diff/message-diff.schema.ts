import type { ComponentSchemaDefinition } from "@hex-core/registry";

const SIDE = "{ label: ReactNode; content: ReactNode; meta?: ReactNode; footer?: ReactNode }";

export const messageDiffSchema: ComponentSchemaDefinition = {
	name: "message-diff",
	displayName: "MessageDiff",
	description:
		"Two assistant answers to the same prompt, side by side, with the words that differ marked. For comparing models, prompts or retries.",
	category: "ai",
	subcategory: "chat",
	props: [
		{ name: "left", type: "object", required: true, description: `First answer: ${SIDE}.` },
		{ name: "right", type: "object", required: true, description: `Second answer, same shape as left: ${SIDE}.` },
		{
			name: "highlight",
			type: "boolean",
			required: false,
			default: true,
			description:
				"Mark the words that differ. Works when both contents are strings; other content is shown as it is. Very long texts are compared by line.",
		},
		{
			name: "collapseBelow",
			type: "enum",
			required: false,
			default: "md",
			description: "Below this Tailwind breakpoint the answers stack.",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			default: "Compare answers",
			description: "Accessible name of the pair. Set it when a page has more than one comparison.",
		},
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the root grid." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [
		{
			name: "collapseBelow",
			description: "The screen width from which the two answers sit side by side.",
			values: [
				{ value: "sm", description: "Side by side from 640px.", useWhen: "both answers are a sentence or two" },
				{ value: "md", description: "Side by side from 768px.", useWhen: "the comparison has the width of the page to itself" },
				{ value: "lg", description: "Side by side from 1024px.", useWhen: "the page also has a sidebar, or the answers hold code or tables" },
			],
			default: "md",
		},
	],
	slots: [
		{ name: "left.content", description: "The first answer: a string to compare, or rendered Markdown.", required: true, acceptedTypes: ["string", "ReactNode"] },
		{ name: "right.content", description: "The second answer: a string to compare, or rendered Markdown.", required: true, acceptedTypes: ["string", "ReactNode"] },
		{ name: "left.footer", description: "Row under an answer (right.footer too), such as a preference button.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils", "ai/message/message"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["card", "card-foreground", "border", "muted", "muted-foreground", "foreground", "chart-4"],
	examples: [
		{
			title: "Before and after a prompt change",
			description: "Plain strings, so the words that differ are marked.",
			code: '<MessageDiff\n  left={{ label: "Prompt v1", meta: "1.2s", content: "Give 30 days of written notice." }}\n  right={{ label: "Prompt v2", meta: "1.6s", content: "Give 60 days of written notice by email." }}\n/>',
			composition: ["evals", "compare", "diff"],
		},
		{
			title: "Pick the better answer",
			description: "The footer of each side holds a button that records the preference.",
			code: '<MessageDiff\n  left={{ label: "Model A", content: a, footer: <Button size="sm" onClick={() => prefer("a")}>Prefer A</Button> }}\n  right={{ label: "Model B", content: b, footer: <Button size="sm" onClick={() => prefer("b")}>Prefer B</Button> }}\n/>',
			composition: ["evals", "compare", "feedback"],
		},
		{
			title: "Rendered Markdown",
			description: "Formatted answers are shown side by side without marks.",
			code: '<MessageDiff\n  left={{ label: "Model A", content: <Markdown>{a}</Markdown> }}\n  right={{ label: "Model B", content: <Markdown>{b}</Markdown> }}\n  collapseBelow="lg"\n/>',
			composition: ["evals", "compare", "markdown"],
		},
	],
	ai: {
		whenToUse:
			"When a person compares two answers to the same prompt: two models, two prompt versions, or an answer before and after a retry. Pass plain strings to mark the words that differ, and use the footer to collect a preference.",
		whenNotToUse:
			"Use Branch to flip between versions of one answer inside a chat. Use MessageList for turns that follow each other. Use CompareTable to compare features rather than text. It compares two answers only, not three or more.",
		commonMistakes: [
			"Passing rendered Markdown and expecting marked words: only two plain strings are compared",
			"Comparing answers to different prompts: nearly every word is marked and the result says nothing",
			"Reading a mark as an error: it only means the text is on that side and not on the other",
			"Putting the score or latency in the content: it is then compared as text. Use meta",
		],
		antiPatterns: [
			{
				mistake: "Showing alternative answers side by side in a normal chat",
				insteadUse: "branch",
				why: "In a chat the user reads one answer at a time. Branch keeps the versions in place with previous and next buttons.",
			},
			{
				mistake: "Comparing two source files",
				insteadUse: "code-block",
				why: "There are no line numbers, syntax colors or added and removed rows here. Show a patch in a code block with the diff language.",
			},
		],
		relatedComponents: ["message", "branch", "markdown", "compare-table", "message-actions"],
		accessibilityNotes:
			"The pair is a named group and each answer is a figure named by its label. Differing words use the mark element with an underline as well as a tint, so they do not rely on color. Most screen readers do not announce mark, so state the outcome in words when the difference matters. Give the footer buttons names that say which answer they pick.",
	},
	tags: ["ai", "evals", "diff", "compare", "message", "preference"],
};
