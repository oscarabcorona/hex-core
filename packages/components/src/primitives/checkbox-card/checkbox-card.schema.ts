import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for CheckboxCard. */
export const checkboxCardSchema: ComponentSchemaDefinition = {
	name: "checkbox-card",
	displayName: "CheckboxCard",
	description: "A checkbox drawn as a card with a title, description and icon. The whole card toggles it.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "title",
			type: "ReactNode",
			required: true,
			description: "Card heading, and the accessible name of the checkbox",
		},
		{
			name: "description",
			type: "ReactNode",
			required: false,
			description: "Supporting text, read as the description of the checkbox",
		},
		{
			name: "icon",
			type: "ReactNode",
			required: false,
			description: "Decorative icon shown before the text",
		},
		{
			name: "children",
			type: "ReactNode",
			required: false,
			description: "Extra non-interactive content under the description, such as a price",
		},
		{
			name: "checked",
			type: "boolean",
			required: false,
			description: "Controlled state: true, false or \"indeterminate\"",
		},
		{
			name: "defaultChecked",
			type: "boolean",
			required: false,
			description: "State on first render when uncontrolled",
		},
		{
			name: "onCheckedChange",
			type: "function",
			required: false,
			description: "Called with the new state: (checked: boolean | \"indeterminate\") => void",
		},
		{ name: "name", type: "string", required: false, description: "Form field name" },
		{
			name: "value",
			type: "string",
			required: false,
			default: "on",
			description: "Value submitted when ticked",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the card",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require the card to be ticked before the form can be submitted",
		},
		{
			name: "aria-invalid",
			type: "boolean",
			required: false,
			description: "Mark the value as invalid",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional class names",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the checkbox button inside the card. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "icon",
			description: "Decorative icon before the text",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "title",
			description: "Heading and accessible name",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "description",
			description: "Supporting text",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "children",
			description: "Extra content under the description",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-checkbox", "clsx", "tailwind-merge"],
		internal: ["primitives/checkbox/checkbox", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"input",
		"background",
		"foreground",
		"primary",
		"accent",
		"muted-foreground",
		"ring",
		"destructive",
	],
	examples: [
		{
			title: "Add-on",
			description: "An optional extra with its price",
			code: "<CheckboxCard\n  name=\"addons\"\n  value=\"backups\"\n  defaultChecked\n  title=\"Daily backups\"\n  description=\"Keep 30 days of history.\"\n>\n  <span className=\"text-sm font-medium\">$5 a month</span>\n</CheckboxCard>",
			composition: ["form", "pricing", "multi-select"],
		},
		{
			title: "Set of cards",
			description: "Two cards in a labelled group, sharing one field name",
			code: "<div role=\"group\" aria-label=\"Integrations\" className=\"grid gap-3 sm:grid-cols-2\">\n  <CheckboxCard name=\"apps\" value=\"calendar\" title=\"Calendar\" description=\"Sync events both ways.\" />\n  <CheckboxCard name=\"apps\" value=\"chat\" title=\"Chat\" description=\"Post updates to a channel.\" />\n</div>",
			composition: ["form", "onboarding", "grid"],
		},
	],
	ai: {
		whenToUse: "Use for a few optional choices that each need a sentence, a price or an icon to be understood: add-ons, integrations, onboarding interests. Any number can be ticked.",
		whenNotToUse: "Don't use for short plain options (use Checkbox or CheckboxGroup). Don't use when only one card may be picked (use RadioCard). Don't use for a card that opens a page (use Card with a link).",
		commonMistakes: [
			"Putting a link or a button inside the card: a control inside a label is confusing to click and to announce",
			"Rendering several cards without a labelled role=\"group\" or fieldset around them",
			"Writing the only explanation in the icon, which is hidden from screen readers",
		],
		antiPatterns: [
			{
				mistake: "Using CheckboxCard for plans where one must be chosen",
				insteadUse: "radio-card",
				why: "Checkboxes say that several can be picked. RadioCard announces one choice and moves with the arrow keys.",
			},
			{
				mistake: "Using CheckboxCard as a large link",
				insteadUse: "card",
				why: "A checkbox is announced as a state to change, not as a place to go.",
			},
		],
		relatedComponents: ["checkbox", "radio-card", "checkbox-group", "card"],
		accessibilityNotes: "The card is a label around a real checkbox, so pointer users can press anywhere and keyboard users get one Tab stop that toggles with Space. The title is the accessible name and the description is linked with aria-describedby. The focus ring is drawn around the whole card. The tick shows the state in addition to the border color.",
	},
	tags: ["checkbox", "card", "option", "form", "selectable"],
};
