import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const kbdSchema: ComponentSchemaDefinition = {
	name: "kbd",
	displayName: "Kbd",
	description:
		"A keyboard key, or a combination of keys, for showing shortcuts. Symbols such as ⌘ and ⇧ are read by name in screen readers.",
	category: "primitive",
	subcategory: "display",
	props: [
		{ name: "label", type: "string", required: false, description: "Kbd only. Name read instead of the visible content. Common symbols already have an English name." },
		{ name: "size", type: "enum", required: false, default: "md", description: "Kbd only. Height of the key.", enumValues: ["sm", "md", "lg"] },
		{ name: "separator", type: "ReactNode", required: false, default: "+", description: "KbdGroup only. Visible mark between keys; null shows none." },
		{ name: "separatorLabel", type: "string", required: false, default: "plus", description: "KbdGroup only. Word read between keys." },
		{ name: "children", type: "ReactNode", required: true, description: "The key text for Kbd; Kbd elements for KbdGroup." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the kbd element. Needs React 19." },
	],
	variants: [
		{
			name: "size",
			description: "Height of the key.",
			values: [
				{ value: "sm", description: "20px high.", useWhen: "inside a menu row, tooltip or input" },
				{ value: "md", description: "24px high.", useWhen: "inside a sentence or a table of shortcuts" },
				{ value: "lg", description: "32px high.", useWhen: "a shortcut that is the subject, such as an onboarding step" },
			],
			default: "md",
		},
	],
	slots: [{ name: "children", description: "Key text, or the keys of a combination.", required: true, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["muted", "muted-foreground", "foreground"],
	examples: [
		{
			title: "Key combination",
			description: "Read as Command plus K",
			code: '<KbdGroup>\n  <Kbd>⌘</Kbd>\n  <Kbd>K</Kbd>\n</KbdGroup>',
			composition: ["shortcut", "command-menu"],
		},
		{
			title: "Key sequence",
			description: "Keys pressed one after the other",
			code: '<KbdGroup separator="then" separatorLabel="then">\n  <Kbd>G</Kbd>\n  <Kbd>H</Kbd>\n</KbdGroup>',
			composition: ["shortcut", "help"],
		},
		{
			title: "Inside a sentence",
			description: "A single key in running text",
			code: '<p className="text-sm">\n  Press <Kbd size="sm">Esc</Kbd> to close the panel.\n</p>',
			composition: ["content", "help"],
		},
	],
	ai: {
		whenToUse:
			"Use to show which keys to press: shortcut lists, menu rows, tooltips and help text. Group keys that belong to one shortcut.",
		whenNotToUse:
			"Don't use for code, file names or commands (use inline-code). Don't use as a button, since a key drawn on screen does nothing when clicked (use button). Don't use for status or counts (use badge).",
		commonMistakes: [
			"Writing a whole shortcut in one key, such as ⌘K: use one key each inside a group, so it is read correctly",
			"Showing ⌘ to everyone: Windows and Linux users need Ctrl",
			"Using an uncommon symbol without a label, so screen readers skip it",
		],
		antiPatterns: [
			{ mistake: "Wrapping a terminal command in a key", insteadUse: "inline-code", why: "The kbd element means user input from the keyboard; a command is code." },
			{ mistake: "Making a key clickable to run the shortcut", insteadUse: "button", why: "A key has no role, focus or keyboard support as a control." },
		],
		relatedComponents: ["command", "tooltip", "dropdown-menu", "inline-code"],
		accessibilityNotes:
			"Uses the native kbd element, nested for a combination as HTML defines it. Symbols are hidden from screen readers and replaced with their name in hidden text, and the mark between keys is read as a word. The names are English; set your own for other languages. Showing a shortcut does not register it: the app must handle the keys.",
	},
	tags: ["kbd", "keyboard", "shortcut", "hotkey", "key"],
};
