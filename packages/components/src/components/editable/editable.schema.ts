import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const editableSchema: ComponentSchemaDefinition = {
	name: "editable",
	displayName: "Editable",
	description:
		"Text that turns into an input when clicked. Enter saves, Escape restores the old text, and leaving the input saves, discards or keeps editing.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "label",
			type: "string",
			required: true,
			description: "What the text is, such as Project name. Names both the preview and the input.",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled committed text.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			default: "",
			description: "Initial committed text for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the new text when an edit is committed and the text changed: (value: string) => void",
		},
		{
			name: "editing",
			type: "boolean",
			required: false,
			description: "Controlled editing state.",
		},
		{
			name: "defaultEditing",
			type: "boolean",
			required: false,
			default: false,
			description:
				"Whether it starts in editing state for uncontrolled usage. The input takes focus on load.",
		},
		{
			name: "onEditingChange",
			type: "function",
			required: false,
			description: "Called when editing starts or ends: (editing: boolean) => void",
		},
		{
			name: "blurBehavior",
			type: "enum",
			required: false,
			default: "commit",
			description: "What leaving the input does: save, discard, or stay in editing.",
			enumValues: ["commit", "cancel", "none"],
		},
		{
			name: "placeholder",
			type: "string",
			required: false,
			default: "Empty",
			description: "Shown in the preview when the text is empty.",
		},
		{
			name: "editLabel",
			type: "string",
			required: false,
			description:
				"Hint read after the text on the preview button. Defaults to Edit and the label in lower case. Set it when the page is not in English.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description:
				"Refuse empty text: Enter does nothing, and leaving the input restores the old text.",
		},
		{
			name: "maxLength",
			type: "number",
			required: false,
			description: "Longest text the input accepts.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Turn editing off and mute the preview.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name for the committed text.",
		},
		{
			name: "textClassName",
			type: "string",
			required: false,
			description:
				"Extra CSS classes for the preview and the input, for example a heading's text size.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes for the outer wrapper, for example a width.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["primitives/input/input", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"input",
		"background",
		"ring",
		"foreground",
		"muted-foreground",
		"accent",
		"destructive",
	],
	examples: [
		{
			title: "Project name",
			description: "Click the text to rename it",
			code: '<Editable label="Project name" defaultValue="Atlas" required />',
			composition: ["edit-in-place"],
		},
		{
			title: "Discard unless confirmed",
			description: "Only Enter saves",
			code: '<Editable label="Budget code" defaultValue="FIN-204" blurBehavior="cancel" />',
			composition: ["edit-in-place", "settings"],
		},
		{
			title: "Save to a server",
			description: "Runs once per edit, and only when the text changed",
			code: 'import { useState } from "react";\nimport { Editable } from "@/components/ui/editable";\n\nexport function Example() {\n  const [title, setTitle] = useState("Q3 plan");\n  async function rename(next: string) {\n    const previous = title;\n    setTitle(next);\n    const response = await fetch("/api/title", { method: "PUT", body: next });\n    if (!response.ok) setTitle(previous);\n  }\n  return <Editable label="Title" value={title} onValueChange={rename} textClassName="text-lg font-semibold" />;\n}',
			composition: ["edit-in-place", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use for one short text that is mostly read and sometimes changed where it is shown: a document title, a column name, a label in a list.",
		whenNotToUse:
			"Don't use in a form that people fill in from top to bottom (use Input with Field). Don't use for long or formatted text (use Textarea in a Dialog).",
		commonMistakes: [
			"Saving on every key. onValueChange already runs once, when the edit is committed",
			"Using it for text that must be filled in. People do not see that it can be edited until they reach it",
			"Setting blurBehavior to none without telling people to press Enter or Escape",
			"Wrapping it in a heading and losing the heading for screen readers. Keep a real heading elsewhere, because the preview is a button",
		],
		antiPatterns: [
			{
				mistake: "Using Editable for every field of a sign-up or checkout form",
				insteadUse: "input",
				why: "An always-visible input shows what is expected and needs one step fewer.",
			},
			{
				mistake: "Editing several related values with one Editable each and a shared Save button",
				insteadUse: "dialog",
				why: "Each Editable saves by itself, so a shared save or cancel needs a form in a dialog.",
			},
		],
		relatedComponents: ["input", "field", "dialog", "textarea"],
		accessibilityNotes:
			"The preview is a button whose name is the text followed by the edit hint. Editing moves focus into the input and selects the text; after Enter or Escape, focus returns to the preview. Escape cancels the edit without closing a surrounding dialog. A blur leaves focus where the user went. Empty text with required sets aria-invalid.",
	},
	tags: ["editable", "inline edit", "rename", "edit in place", "input"],
};
