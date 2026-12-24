import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const fieldSchema: ComponentSchemaDefinition = {
	name: "field",
	displayName: "Field",
	description:
		"Label, control, description and error message wired together by id, with built-in validation and no form library. For forms built on react-hook-form, use Form instead.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "name",
			type: "string",
			required: false,
			description: "Field: form name of the control. It wins over a name on the control itself.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Field: disable the control and mute the label.",
		},
		{
			name: "invalid",
			type: "boolean",
			required: false,
			default: false,
			description:
				"Field: mark the field invalid from outside, for example from a server response.",
		},
		{
			name: "validate",
			type: "function",
			required: false,
			description:
				"Field: custom check, run after the browser's own constraints pass. Return a message, a list of messages, or null when the value is fine. The value is the text, or true / false for a Switch or Checkbox in FieldControl. May be async: (value: unknown) => string | string[] | null",
		},
		{
			name: "validationMode",
			type: "enum",
			required: false,
			default: "onBlur",
			description: "Field: when to check the value.",
			enumValues: ["onBlur", "onChange"],
		},
		{
			name: "asChild",
			type: "boolean",
			required: false,
			default: false,
			description:
				"FieldControl: connect the single child (Textarea, BasicSelect, Switch) instead of rendering an Input.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"FieldControl: called with the new text on every change: (value: string) => void",
		},
		{
			name: "match",
			type: "enum",
			required: false,
			description:
				"FieldError: show only for this failed browser check, to word each problem yourself. Pass true to always show it.",
			enumValues: [
				"badInput",
				"customError",
				"patternMismatch",
				"rangeOverflow",
				"rangeUnderflow",
				"stepMismatch",
				"tooLong",
				"tooShort",
				"typeMismatch",
				"valueMissing",
			],
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes, accepted by every part.",
		},
	],
	variants: [],
	slots: [
		{
			name: "FieldLabel",
			description: "The visible name of the control.",
			required: false,
		},
		{
			name: "FieldControl",
			description: "The control: an Input by default, or its child with asChild.",
			required: false,
		},
		{
			name: "FieldDescription",
			description: "Help text read after the label.",
			required: false,
		},
		{
			name: "FieldError",
			description: "Error message, rendered only while the field is invalid.",
			required: false,
		},
	],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "clsx", "tailwind-merge"],
		internal: ["primitives/input/input", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "muted-foreground", "destructive"],
	examples: [
		{
			title: "Email field",
			description: "Label, help text and the browser message on error",
			code: '<Field name="email">\n  <FieldLabel>Email</FieldLabel>\n  <FieldControl type="email" placeholder="you@example.com" required />\n  <FieldDescription>We only use it for receipts.</FieldDescription>\n  <FieldError />\n</Field>',
			composition: ["form"],
		},
		{
			title: "Error from the server",
			description: "invalid shows the error without running any check",
			code: '<Field name="username" invalid>\n  <FieldLabel>Username</FieldLabel>\n  <FieldControl defaultValue="admin" />\n  <FieldError>That username is taken.</FieldError>\n</Field>',
			composition: ["form", "error-state"],
		},
		{
			title: "Another control",
			description: "asChild connects controls that are not an Input",
			code: '<Field name="bio">\n  <FieldLabel>Bio</FieldLabel>\n  <FieldControl asChild>\n    <Textarea rows={3} />\n  </FieldControl>\n  <FieldDescription>Shown on your public profile.</FieldDescription>\n</Field>',
			composition: ["form", "settings"],
		},
		{
			title: "Your own rule",
			description: "validate returns the message to show",
			code: '<Field\n  name="slug"\n  validationMode="onChange"\n  validate={(value) => (/^[a-z-]*$/.test(String(value)) ? null : "Use lowercase letters and dashes.")}\n>\n  <FieldLabel>Project address</FieldLabel>\n  <FieldControl />\n  <FieldError />\n</Field>',
			composition: ["form"],
		},
	],
	ai: {
		whenToUse:
			"Use for each labelled control in a form that uses native submission, server actions or plain state. It gives the control its name, description and error with no ids to manage.",
		whenNotToUse:
			"Don't use inside a react-hook-form form (use Form, whose parts read errors from that library). Don't use to name a group of several controls (use Fieldset).",
		commonMistakes: [
			"Wrapping a Textarea, Select or Switch in FieldControl without asChild. Without it an Input is rendered and the child is ignored",
			"Wrapping NumberField, PasswordField or Autocomplete in FieldControl. They connect to Field on their own, so place them directly inside it",
			"Setting htmlFor and id by hand to other values. The parts already share an id",
			"Putting two controls in one Field. The label names only one of them",
			"Relying on it to block submission for async checks. Repeat them on the server",
			"Relying on validate alone for a Switch or Checkbox that must be on. The message shows but the form still submits, so set required on the control too",
		],
		antiPatterns: [
			{
				mistake: "Mixing Field with react-hook-form register and error objects",
				insteadUse: "form",
				why: "Form reads validity from that library. With Field there would be two sources of truth for the same error.",
			},
			{
				mistake: "Using one Field to label a set of radios or address inputs",
				insteadUse: "fieldset",
				why: "A group needs a legend that is read before each control inside it.",
			},
		],
		relatedComponents: ["form", "fieldset", "input", "label", "input-group"],
		accessibilityNotes:
			"The label is tied to the control, and the description and error are added to its aria-describedby. While invalid, the control has aria-invalid and the error is an alert, so it is announced when it appears. A required but untouched field shows no error on blur. The error is text, not only a red border.",
	},
	tags: ["field", "form", "label", "validation", "error", "description"],
};
