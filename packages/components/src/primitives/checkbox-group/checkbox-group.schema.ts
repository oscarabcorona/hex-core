import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for CheckboxGroup. */
export const checkboxGroupSchema: ComponentSchemaDefinition = {
	name: "checkbox-group",
	displayName: "CheckboxGroup",
	description: "A set of related checkboxes with one shared list of values, and an optional select-all parent that shows a mixed state when only some are ticked.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description: "Controlled list of ticked values (string[])",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description: "Ticked values on first render when uncontrolled (string[])",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the new list: (value: string[]) => void",
		},
		{
			name: "allValues",
			type: "object",
			required: false,
			description: "Every value in the group (string[]). Needed only with CheckboxGroupParent",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Each ticked value is submitted under it",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every checkbox",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require at least one ticked checkbox before the form can be submitted",
		},
		{
			name: "CheckboxGroupItem.value",
			type: "string",
			required: true,
			description: "Value added to the list when ticked",
		},
		{
			name: "CheckboxGroupItem.description",
			type: "ReactNode",
			required: false,
			description: "Secondary text, read as the description of the checkbox",
		},
		{
			name: "CheckboxGroupItem.disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable one checkbox. Select-all leaves it as it is",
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
			name: "CheckboxGroupParent",
			description: "Select-all checkbox. Needs allValues on the group",
			required: false,
			acceptedTypes: ["CheckboxGroupParent"],
		},
		{
			name: "CheckboxGroupItem",
			description: "One labelled checkbox",
			required: true,
			acceptedTypes: ["CheckboxGroupItem"],
		},
	],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"primary",
		"primary-foreground",
		"input",
		"background",
		"foreground",
		"muted-foreground",
		"ring",
	],
	examples: [
		{
			title: "Select all",
			description: "A parent checkbox that controls three options",
			code: "<CheckboxGroup aria-label=\"Toppings\" allValues={[\"olives\", \"basil\", \"corn\"]} defaultValue={[\"basil\"]}>\n  <CheckboxGroupParent>All toppings</CheckboxGroupParent>\n  <div className=\"grid gap-2 ps-6\">\n    <CheckboxGroupItem value=\"olives\">Olives</CheckboxGroupItem>\n    <CheckboxGroupItem value=\"basil\">Basil</CheckboxGroupItem>\n    <CheckboxGroupItem value=\"corn\">Corn</CheckboxGroupItem>\n  </div>\n</CheckboxGroup>",
			composition: ["form", "multi-select"],
		},
		{
			title: "Required in a form",
			description: "At least one channel, with descriptions",
			code: "<CheckboxGroup name=\"channels\" required aria-label=\"Notification channels\">\n  <CheckboxGroupItem value=\"email\" description=\"A digest every morning.\">Email</CheckboxGroupItem>\n  <CheckboxGroupItem value=\"push\" description=\"As things happen.\">Push</CheckboxGroupItem>\n</CheckboxGroup>",
			composition: ["form", "settings"],
		},
	],
	ai: {
		whenToUse: "Use when the user picks any number of options from a short visible list and you want one array of values, a select-all checkbox, or an \"at least one\" rule. Good for notification channels, permissions and filters.",
		whenNotToUse: "Don't use for a single yes or no (use Checkbox). Don't use when only one option may be picked (use RadioGroup). Don't use for more than about ten options (use MultiCombobox, which can search).",
		commonMistakes: [
			"Adding CheckboxGroupParent without allValues: it has nothing to select",
			"Leaving a value out of allValues, so the parent shows as fully ticked too early",
			"Putting Checkbox inside the group: it does not join the shared state. Use CheckboxGroupItem",
			"Leaving out aria-label or aria-labelledby on the group",
		],
		antiPatterns: [
			{
				mistake: "Using CheckboxGroup where exactly one option is valid",
				insteadUse: "radio-group",
				why: "Checkboxes promise that several can be ticked. RadioGroup announces one choice out of a set.",
			},
			{
				mistake: "Listing dozens of options",
				insteadUse: "multi-combobox",
				why: "A long list takes many Tab stops, one per checkbox. MultiCombobox filters as the user types.",
			},
		],
		relatedComponents: ["checkbox", "radio-group", "multi-combobox", "checkbox-card", "listbox"],
		accessibilityNotes: "The root has role=\"group\" and needs aria-label or aria-labelledby. Each checkbox is its own Tab stop and toggles with Space. The parent reports aria-checked=\"mixed\" when some options are ticked, and points at the options with aria-controls. Descriptions are linked with aria-describedby. The whole row is the pointer target.",
	},
	tags: ["checkbox", "group", "select-all", "indeterminate", "multi-select", "form"],
};
