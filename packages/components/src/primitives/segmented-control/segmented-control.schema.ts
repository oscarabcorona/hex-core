import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for SegmentedControl. */
export const segmentedControlSchema: ComponentSchemaDefinition = {
	name: "segmented-control",
	displayName: "SegmentedControl",
	description: "Compact single-choice control: two to five short options side by side, with an indicator that slides to the selected one. Built on native radio inputs.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{ name: "value", type: "string", required: false, description: "Controlled selected value" },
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
			description: "Called when another segment is picked: (value: string) => void",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Without it the control stays out of the form data",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			default: "md",
			description: "Height and text size of every segment",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every segment. SegmentedControlItem takes its own disabled too",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a choice before the form can be submitted",
		},
		{
			name: "fullWidth",
			type: "boolean",
			required: false,
			default: false,
			description: "Stretch to the container width with equal segments",
		},
		{
			name: "SegmentedControlItem.value",
			type: "string",
			required: true,
			description: "Value reported when the segment is selected",
		},
		{
			name: "SegmentedControlItem.aria-label",
			type: "string",
			required: false,
			description: "Accessible name of an icon-only segment",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name, when there is no visible label",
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
	variants: [
		{
			name: "size",
			description: "Height and text size of every segment.",
			values: [
				{
					value: "sm",
					description: "28px segments with extra-small text.",
					useWhen: "the control sits in a dense toolbar or a table header",
				},
				{
					value: "md",
					description: "32px segments with small text.",
					useWhen: "default for page filters and view switches",
				},
				{
					value: "lg",
					description: "36px segments with base text.",
					useWhen: "the choice is the main one on the screen, or the layout is mostly touch",
				},
			],
			default: "md",
		},
	],
	slots: [
		{
			name: "children",
			description: "SegmentedControlItem elements, one per option",
			required: true,
			acceptedTypes: ["SegmentedControlItem"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["muted", "muted-foreground", "background", "foreground", "ring", "destructive"],
	examples: [
		{
			title: "Range switch",
			description: "Three time ranges with one selected",
			code: "<SegmentedControl defaultValue=\"week\" aria-label=\"Range\">\n  <SegmentedControlItem value=\"day\">Day</SegmentedControlItem>\n  <SegmentedControlItem value=\"week\">Week</SegmentedControlItem>\n  <SegmentedControlItem value=\"month\">Month</SegmentedControlItem>\n</SegmentedControl>",
			composition: ["filters", "dashboard", "toolbar"],
		},
		{
			title: "Form field",
			description: "Full width, required, submitted under its name",
			code: "<SegmentedControl name=\"billing\" required fullWidth aria-label=\"Billing period\">\n  <SegmentedControlItem value=\"monthly\">Monthly</SegmentedControlItem>\n  <SegmentedControlItem value=\"yearly\">Yearly</SegmentedControlItem>\n</SegmentedControl>",
			composition: ["form", "single-answer"],
		},
	],
	ai: {
		whenToUse: "Use to switch between two to five short, equally weighted options where seeing all of them at once helps: a time range, a list or grid layout, a billing period. The change usually applies at once.",
		whenNotToUse: "Don't use to switch between panels of content (use Tabs, which links each tab to its panel). Don't use for more than five options or long labels (use Select or RadioGroup). Don't use for on/off (use Switch) or for several choices at once (use ToggleGroup).",
		commonMistakes: [
			"Leaving out aria-label or aria-labelledby on the root, so the group is announced without a question",
			"Icon-only segments without aria-label on SegmentedControlItem",
			"More than five segments, or labels long enough to overflow a phone screen",
			"Expecting form data without setting name: an unnamed control is never submitted",
		],
		antiPatterns: [
			{
				mistake: "Using SegmentedControl to show and hide content panels",
				insteadUse: "tabs",
				why: "Tabs ties each trigger to its panel with aria-controls, so a screen reader user can find the content. A radio group only reports a value.",
			},
			{
				mistake: "Using SegmentedControl with a single On and Off pair",
				insteadUse: "switch",
				why: "A switch is announced as on or off. Two radios make the user hear and compare two options.",
			},
			{
				mistake: "Letting the user pick several segments",
				insteadUse: "toggle-group",
				why: "Radio semantics allow one choice. ToggleGroup supports multiple pressed items.",
			},
		],
		relatedComponents: ["tabs", "radio-group", "toggle-group", "select"],
		accessibilityNotes: "The root has role=\"radiogroup\" and needs aria-label or aria-labelledby. Segments are native radio inputs: Tab reaches the selected one, and the arrow keys move and select. Left and right follow the reading direction. The selected segment has a raised fill as well as a stronger text color. The indicator stops sliding under prefers-reduced-motion.",
	},
	tags: ["segmented", "toggle", "radio", "switcher", "tabs", "filter"],
};
