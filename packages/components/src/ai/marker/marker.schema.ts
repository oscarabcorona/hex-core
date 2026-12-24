import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const markerSchema: ComponentSchemaDefinition = {
	name: "marker",
	displayName: "Marker",
	description:
		"A divider or short note between the messages of a conversation: a date, a compacted context, a model change, or an error that belongs to no message.",
	category: "ai",
	subcategory: "chat",
	props: [
		{
			name: "variant",
			type: "enum",
			required: false,
			default: "line",
			description: "`line` draws a rule on both sides of the text, `note` draws a box around it.",
			enumValues: ["line", "note"],
		},
		{
			name: "tone",
			type: "enum",
			required: false,
			default: "neutral",
			description: "What the marker reports. Every tone but `neutral` adds an icon and a word for screen readers.",
			enumValues: ["neutral", "info", "success", "warning", "error"],
		},
		{ name: "icon", type: "ReactNode", required: false, description: "Replaces the icon of the tone. Pass null for no icon." },
		{
			name: "dateTime",
			type: "string",
			required: false,
			description: "Machine-readable date or time (ISO 8601). Wraps the text in a time element.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Replacement words that say the tone to screen readers, for translation: info, success, warning, error",
		},
		{ name: "children", type: "ReactNode", required: true, description: "The text of the marker. Keep it to one sentence." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the root." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [
		{
			name: "variant",
			description: "How much the marker stands out.",
			values: [
				{ value: "line", description: "Text between two rules.", useWhen: "it separates parts of the conversation: a date, a model change, a new topic" },
				{ value: "note", description: "Text in a bordered box.", useWhen: "the user should read it: what was compacted, a limit, a failed connection" },
			],
			default: "line",
		},
		{
			name: "tone",
			description: "What the marker reports.",
			values: [
				{ value: "neutral", description: "Muted text, no icon.", useWhen: "it is structure rather than news: dates, unread lines, compacted context" },
				{ value: "info", description: "Blue info icon.", useWhen: "something changed and nothing is wrong: the model, a tool, a participant" },
				{ value: "success", description: "Green check icon.", useWhen: "something finished: memory saved, file indexed" },
				{ value: "warning", description: "Amber warning icon.", useWhen: "the user may need to act soon: a limit is near, the context is almost full" },
				{ value: "error", description: "Red text and icon.", useWhen: "something failed outside any one message: connection lost, session expired" },
			],
			default: "neutral",
		},
	],
	slots: [
		{ name: "children", description: "The text, which can hold a link or a small button.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "icon", description: "Icon in place of the default one.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["border", "muted", "muted-foreground", "foreground", "destructive", "chart-2", "chart-3", "chart-4"],
	examples: [
		{
			title: "Date divider",
			description: "Separates the messages of two days.",
			code: '<Marker dateTime="2026-03-14">Saturday, March 14</Marker>',
			composition: ["chat", "divider", "date"],
		},
		{
			title: "Context compacted",
			description: "A note that tells the user earlier messages were summarized.",
			code: '<Marker variant="note">Context compacted. The first 42 messages are now a summary.</Marker>',
			composition: ["chat", "note", "context"],
		},
		{
			title: "Model changed",
			description: "A small divider with the info icon.",
			code: '<Marker tone="info">Model changed to Large</Marker>',
			composition: ["chat", "divider", "status"],
		},
		{
			title: "Lost connection",
			description: "An error that belongs to the conversation, not to one message.",
			code: '<Marker variant="note" tone="error">The connection was lost. Your last message was not sent.</Marker>',
			composition: ["chat", "note", "error"],
		},
	],
	ai: {
		whenToUse:
			"Between messages, for things that happened to the conversation itself: a new day, a model change, compacted context, a lost connection. Use the line variant for structure and the note variant for text the user should read.",
		whenNotToUse:
			"Use Message for anything a person or the assistant said. Use Alert for a problem with the whole page. Use Separator for a plain rule without text. Use LoadingIndicator while the assistant is working.",
		commonMistakes: [
			"Using the error tone for a failed tool call: that failure belongs in the ToolCall, next to its input",
			"Writing a paragraph in the line variant: the rules shrink to nothing. Switch to the note variant",
			"Passing only dateTime without text: the machine-readable date is never shown, so write the date as the text too",
			"Marking every message with its time: put a marker only where the day changes",
		],
		antiPatterns: [
			{
				mistake: "Using a marker for a problem that blocks the whole page",
				insteadUse: "alert",
				why: "A marker scrolls away with the messages. An alert stays in place and is announced at once.",
			},
			{
				mistake: "Using a marker for text the assistant wrote",
				insteadUse: "message",
				why: "A marker is the app talking. Message shows who is speaking and gives long text room.",
			},
		],
		relatedComponents: ["message", "message-list", "conversation", "separator", "alert", "context"],
		accessibilityNotes:
			"The text is read in order with the messages. The rules and the icon are hidden from screen readers, and every tone but neutral adds a hidden word (Info, Success, Warning, Error), so it never relies on color. It is not a live region on its own: put it inside the message list, which announces new content, or add role=\"status\" if the list is not one.",
	},
	tags: ["ai", "chat", "divider", "date", "note", "system", "conversation"],
};
