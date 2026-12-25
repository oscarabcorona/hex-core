import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const questionnaireSchema: ComponentSchemaDefinition = {
	name: "questionnaire",
	displayName: "Questionnaire",
	description:
		"Lets an assistant ask structured questions inside the chat: one choice, several choices, free text and \"other\". Asks one at a time or all together, then becomes a summary. The questions are plain JSON.",
	category: "ai",
	subcategory: "chat",
	props: [
		{
			name: "requestId",
			type: "string",
			required: false,
			description:
				"Id of this set of questions, such as the tool call id. A new id starts over: the step, answers, problems, summary and lock reset, and an answer still being sent for the old id is ignored. Pass it whenever one card shows several sets in turn.",
		},
		{
			name: "questions",
			type: "object",
			required: true,
			description:
				'Array of questions, plain JSON. Choice: { id: string; type: "single" | "multiple"; label: string; description?: string; required?: boolean; options: { value: string; label: string; description?: string }[]; allowOther?: boolean; otherLabel?: string; maxSelected?: number }. Text: { id: string; type: "text"; label: string; description?: string; required?: boolean; placeholder?: string }. Run model output through `parseQuestionnaire(input: unknown)`, exported beside the component, which accepts a JSON string, an array or { questions }, takes numbers as text, reads types such as "multi" as multiple, fills in missing ids and drops what it can\'t use. It keeps the first 50 questions, and the first 100 options of each.',
		},
		{ name: "title", type: "string", required: false, default: "Questions", description: "Heading of the card and its accessible name." },
		{
			name: "mode",
			type: "enum",
			required: false,
			default: "step",
			description: "`step` asks one question at a time with Back, Next and Skip. `all` shows them together with one Submit.",
			enumValues: ["step", "all"],
		},
		{
			name: "answers",
			type: "object",
			required: false,
			description:
				'Answers by question id. Pass together with onAnswersChange to control them. An answer is { type: "single"; value: string | null; other?: string }, { type: "multiple"; values: string[]; other?: string }, { type: "text"; value: string } or { type: "skipped" }.',
		},
		{ name: "defaultAnswers", type: "object", required: false, description: "First answers when uncontrolled, for example a suggested choice." },
		{
			name: "onAnswersChange",
			type: "function",
			required: false,
			description: "Called with every answer after each change. Signature: (answers: QuestionnaireAnswers) => void.",
		},
		{
			name: "onSubmit",
			type: "function",
			required: false,
			description:
				"Called when the user finishes, with one answer per question; unanswered optional ones are { type: \"skipped\" }. Signature: (answers: QuestionnaireAnswers) => void | PromiseLike<void>. Called once per request: the form locks while the promise is pending and stays locked after a success, also when a controlled submitted is still false. If it throws or rejects, the form stays open, shows errorMessage and can be sent again.",
		},
		{
			name: "submitted",
			type: "boolean",
			required: false,
			description: "Whether it is finished, which shows the summary. Pass it with answers to render an old conversation. Uncontrolled without it.",
		},
		{ name: "disabled", type: "boolean", required: false, default: false, description: "Locks every control." },
		{ name: "submitLabel", type: "string", required: false, default: "Submit", description: "Text of the last button." },
		{
			name: "errorMessage",
			type: "string",
			required: false,
			default: "Your answers could not be sent. Try again.",
			description: "Shown and announced when onSubmit throws or rejects.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts for translation: back, skip, next, sending, optional, progress(step, total), limit(max), other, otherPlaceholder, missingOther, missingText, missingChoice, summary, skipped",
		},
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the card." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root section element. Needs React 19." },
	],
	variants: [
		{
			name: "mode",
			description: "How the questions are laid out.",
			values: [
				{ value: "step", description: "One question at a time.", useWhen: "there are two or more questions in a chat, or the user is on a phone" },
				{ value: "all", description: "Every question at once.", useWhen: "the questions are short and the user may want to compare them before answering" },
			],
			default: "step",
		},
	],
	slots: [],
	dependencies: {
		npm: ["@radix-ui/react-slot", "@radix-ui/react-checkbox", "@radix-ui/react-radio-group", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: [
			"lib/utils",
			"primitives/button/button",
			"primitives/checkbox/checkbox",
			"primitives/input/input",
			"primitives/radio-group/radio-group",
			"primitives/textarea/textarea",
		],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["card", "card-foreground", "border", "input", "background", "foreground", "muted-foreground", "primary", "destructive", "ring"],
	examples: [
		{
			title: "Ask before starting",
			description: "One question at a time, with an \"other\" choice and an optional text question.",
			code: '<Questionnaire\n  title="Before I start"\n  questions={[\n    {\n      id: "audience",\n      type: "single",\n      label: "Who will read the report?",\n      required: true,\n      allowOther: true,\n      options: [\n        { value: "board", label: "The board" },\n        { value: "team", label: "The product team" },\n      ],\n    },\n    { id: "notes", type: "text", label: "Anything else I should know?" },\n  ]}\n/>',
			composition: ["chat", "agent", "form"],
		},
		{
			title: "Render a tool call from the model",
			description: "Parse arguments of unknown shape, and send the answers back as the tool result.",
			code: '<Questionnaire\n  requestId={call.id}\n  questions={parseQuestionnaire(call.args)}\n  onSubmit={(answers) => sendToolResult(call.id, answers)}\n/>',
			composition: ["agent", "tool-use", "json"],
		},
		{
			title: "All together",
			description: "Two short questions with one submit button.",
			code: '<Questionnaire\n  mode="all"\n  title="Export settings"\n  submitLabel="Export"\n  questions={[\n    { id: "format", type: "single", label: "Format", required: true, options: [{ value: "csv", label: "CSV" }, { value: "xlsx", label: "Excel" }] },\n    { id: "columns", type: "multiple", label: "Columns", maxSelected: 2, options: [{ value: "name", label: "Name" }, { value: "email", label: "Email" }, { value: "plan", label: "Plan" }] },\n  ]}\n/>',
			composition: ["chat", "form", "settings"],
		},
	],
	ai: {
		whenToUse:
			"When an assistant needs a few answers before it can go on, and choices are faster than typing: the audience of a report, which account to use, what to leave out. Expose it as a tool whose arguments are the questions, and return the answers as the tool result.",
		whenNotToUse:
			"Use Suggestion for optional follow-up prompts. Use Confirmation for a yes or no to one tool call. Use Form for forms you design yourself, with many fields or their own validation. Use Quiz when answers are right or wrong. For one open question, let the assistant just ask in text.",
		commonMistakes: [
			"Passing model output straight to questions: one missing options array breaks the page. Use parseQuestionnaire",
			"Reusing one card for new questions without requestId: after a submit they show as already answered",
			"Catching the error inside onSubmit: the form takes it as sent and stays locked. Let it throw or reject so the user can try again",
			"Reading value alone: when the user picks \"other\", value is null and the text is in other",
			"Asking ten questions: people leave. Ask at most four, and only what changes the result",
			"Marking everything as required: users then invent answers. Leave optional what the assistant can assume",
			"Reusing an id for two questions: the answers overwrite each other",
			"Adding an \"Other\" option by hand: it has no text field. Set allowOther",
		],
		antiPatterns: [
			{
				mistake: "Asking \"May I send this email?\" as a single-choice question",
				insteadUse: "confirmation",
				why: "Permission needs the exact arguments, a risk level and a record of the decision. Confirmation has them.",
			},
			{
				mistake: "Building a signup or checkout form with it",
				insteadUse: "form",
				why: "There are no email, date or card fields and no custom validation. Form covers those.",
			},
			{
				mistake: "Testing knowledge and scoring the answers",
				insteadUse: "quiz",
				why: "There is no right answer or feedback here. Quiz has both.",
			},
		],
		relatedComponents: ["confirmation", "suggestion", "plan", "form", "quiz", "radio-group", "checkbox"],
		accessibilityNotes:
			"Each question names its control: a radio group (arrow keys move and select), a group of checkboxes, or a text field. Next, Back and Skip move focus to the new question, and submitting moves it to the summary, unless the user has moved on to another part of the page. A missing answer is announced as an alert, linked to the control, and gets focus. The whole row of a choice can be clicked. When maxSelected is reached the remaining checkboxes are disabled, and the limit is part of the group's description.",
	},
	tags: ["ai", "chat", "questions", "form", "survey", "clarify", "elicitation", "json"],
};
