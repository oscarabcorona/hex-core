import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const basicSelectSchema: ComponentSchemaDefinition = {
	name: "basic-select",
	displayName: "Basic Select",
	description:
		"The browser's own select element with Hex styling. Phones open their system picker, and forms, autofill and validation work with no extra code.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "option and optgroup elements.",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled selected option value.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			description: "Initially selected option value for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the chosen option's value: (value: string) => void",
		},
		{
			name: "placeholder",
			type: "string",
			required: false,
			description:
				"Text shown until something is chosen. It cannot be picked again, and its value is an empty string.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the select.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a value before the form can be submitted.",
		},
		{
			name: "autoComplete",
			type: "string",
			required: false,
			description: "Autofill hint, such as country or cc-exp-month.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name. Needed when no visible label is linked to the control.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes for the outer wrapper, for example a width.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the select element. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"input",
		"background",
		"ring",
		"foreground",
		"muted-foreground",
		"popover",
		"popover-foreground",
		"destructive",
	],
	examples: [
		{
			title: "Plan picker",
			description: "Starts on a placeholder and must be answered",
			code: '<BasicSelect aria-label="Plan" name="plan" placeholder="Choose a plan" required>\n  <option value="free">Free</option>\n  <option value="pro">Pro</option>\n  <option value="team">Team</option>\n</BasicSelect>',
			composition: ["form"],
		},
		{
			title: "Grouped options",
			description: "Groups use the native optgroup element",
			code: '<BasicSelect aria-label="Time zone" defaultValue="utc">\n  <option value="utc">UTC</option>\n  <optgroup label="Americas">\n    <option value="lima">Lima</option>\n    <option value="toronto">Toronto</option>\n  </optgroup>\n  <optgroup label="Europe">\n    <option value="madrid">Madrid</option>\n  </optgroup>\n</BasicSelect>',
			composition: ["form", "settings"],
		},
	],
	ai: {
		whenToUse:
			"Use for a plain list of text options in a form, above all on phones, in long forms and wherever autofill matters, such as country or card month.",
		whenNotToUse:
			"Don't use when options need icons, descriptions or custom layout (use Select). Don't use for long lists that people search (use Combobox) or for several choices at once (use MultiCombobox).",
		commonMistakes: [
			"Putting elements other than option and optgroup inside. The browser drops them",
			'Using a real first option as the hint, such as "Select...". Use placeholder, so required can detect that nothing was chosen',
			"Styling the open list. The operating system draws it, so only its colors can change",
			"Expecting a number from onValueChange. Option values are always strings",
		],
		antiPatterns: [
			{
				mistake: "Rebuilding option layouts with icons inside BasicSelect",
				insteadUse: "select",
				why: "Browsers show option text only, so icons and second lines disappear.",
			},
			{
				mistake: "Listing hundreds of options that users know by name",
				insteadUse: "combobox",
				why: "Typing to narrow the list is faster than scrolling it.",
			},
		],
		relatedComponents: ["select", "combobox", "field", "radio-group"],
		accessibilityNotes:
			"It is a native select, so its role, keyboard and type-ahead come from the browser and match the device. Give it a label. The chevron is decorative. When the placeholder is showing, screen readers read it as the current value.",
	},
	tags: ["select", "native select", "dropdown", "form", "options"],
};
