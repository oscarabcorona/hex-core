import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for RadioCard. */
export const radioCardSchema: ComponentSchemaDefinition = {
	name: "radio-card",
	displayName: "RadioCard",
	description: "A radio group whose options are cards with a title, description and icon. The whole card selects the option.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "string",
			required: false,
			description: "On RadioCardGroup: controlled selected value. On RadioCard: the value it stands for (required)",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			description: "Selected value on first render when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the picked value: (value: string) => void",
		},
		{ name: "name", type: "string", required: false, description: "Form field name" },
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every card. RadioCard takes its own disabled too",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a choice before the form can be submitted",
		},
		{
			name: "dir",
			type: "enum",
			required: false,
			description: "Reading direction, which decides what the left and right arrow keys do",
			enumValues: ["ltr", "rtl"],
		},
		{
			name: "RadioCard.title",
			type: "ReactNode",
			required: true,
			description: "Card heading, and the accessible name of the radio",
		},
		{
			name: "RadioCard.description",
			type: "ReactNode",
			required: false,
			description: "Supporting text, read as the description of the radio",
		},
		{
			name: "RadioCard.icon",
			type: "ReactNode",
			required: false,
			description: "Decorative icon shown before the text",
		},
		{
			name: "RadioCard.children",
			type: "ReactNode",
			required: false,
			description: "Extra non-interactive content under the description, such as a price",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name, when there is no visible label",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of the visible element that labels the control",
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
			description: "Every part. Ref to its element. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "RadioCard elements",
			required: true,
			acceptedTypes: ["RadioCard"],
		},
		{
			name: "icon",
			description: "Decorative icon of a RadioCard",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "description",
			description: "Supporting text of a RadioCard",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-radio-group", "clsx", "tailwind-merge"],
		internal: ["primitives/radio-group/radio-group", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["input", "background", "foreground", "primary", "accent", "muted-foreground", "ring"],
	examples: [
		{
			title: "Plan picker",
			description: "Two plans side by side with their prices",
			code: "<RadioCardGroup name=\"plan\" defaultValue=\"pro\" aria-label=\"Plan\" className=\"sm:grid-cols-2\">\n  <RadioCard value=\"free\" title=\"Free\" description=\"For side projects.\">\n    <span className=\"text-sm font-medium\">$0</span>\n  </RadioCard>\n  <RadioCard value=\"pro\" title=\"Pro\" description=\"For small teams.\">\n    <span className=\"text-sm font-medium\">$20 a month</span>\n  </RadioCard>\n</RadioCardGroup>",
			composition: ["pricing", "form", "single-answer"],
		},
		{
			title: "Shipping method",
			description: "A stacked list with one unavailable option",
			code: "<RadioCardGroup defaultValue=\"standard\" aria-label=\"Shipping method\">\n  <RadioCard value=\"standard\" title=\"Standard\" description=\"3 to 5 business days\" />\n  <RadioCard value=\"express\" title=\"Express\" description=\"Next business day\" />\n  <RadioCard value=\"pickup\" title=\"Pickup\" description=\"Not available for this address\" disabled />\n</RadioCardGroup>",
			composition: ["checkout", "commerce", "form"],
		},
	],
	ai: {
		whenToUse: "Use when the user must pick exactly one option and each option needs a sentence, a price or an icon: plans, shipping methods, workspace types. Two to six cards read well.",
		whenNotToUse: "Don't use for short plain options (use RadioGroup or SegmentedControl). Don't use when several cards can be picked (use CheckboxCard). Don't use for long lists (use Select or Listbox).",
		commonMistakes: [
			"Rendering RadioCard outside RadioCardGroup, which throws",
			"Putting a link or a button inside a card: it is inside the label of the radio",
			"Leaving out aria-label or aria-labelledby on RadioCardGroup",
			"Two cards with the same value, which both look selected",
		],
		antiPatterns: [
			{
				mistake: "Letting the user pick several cards",
				insteadUse: "checkbox-card",
				why: "A radio group holds one value. CheckboxCard announces that each card is an independent choice.",
			},
			{
				mistake: "Using RadioCard for one-word options",
				insteadUse: "segmented-control",
				why: "Cards spend space on text that is not there. SegmentedControl shows short options in one row.",
			},
		],
		relatedComponents: ["radio-group", "checkbox-card", "segmented-control", "marketing-pricing"],
		accessibilityNotes: "RadioCardGroup has role=\"radiogroup\" and needs aria-label or aria-labelledby. Tab reaches the selected card, the arrow keys move and select, and disabled cards are skipped. The title names each radio and the description is linked with aria-describedby. The focus ring is drawn around the whole card, and the radio dot shows the state in addition to the border color.",
	},
	tags: ["radio", "card", "option", "plan", "form", "selectable"],
};
