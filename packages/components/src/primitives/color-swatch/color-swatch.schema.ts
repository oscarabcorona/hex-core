import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const colorSwatchSchema: ComponentSchemaDefinition = {
	name: "color-swatch",
	displayName: "Color Swatch",
	description:
		"A named color sample, and a radio group of swatches for picking one color from a fixed set you supply.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "color",
			type: "string",
			required: true,
			description:
				"ColorSwatch: Any CSS color, such as `hsl(var(--chart-1))` or a value from your data.",
		},
		{
			name: "label",
			type: "string",
			required: true,
			description: "ColorSwatch: Name of the color, read by screen readers and shown on hover.",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			description: "ColorSwatch: Swatch size: 24, 32 or 40 pixels.",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "shape",
			type: "enum",
			required: false,
			description: "ColorSwatch: Swatch outline.",
			enumValues: ["circle", "square"],
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "ColorSwatch: Extra class names.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "ColorSwatch: Ref to the swatch. Needs React 19.",
		},
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "ColorSwatchGroup: ColorSwatchItem elements.",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Controlled value of the selected item.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Value selected at first when uncontrolled.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"ColorSwatchGroup: Called with the value of the item the user selects. Signature: (value: string) => void.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description:
				"ColorSwatchGroup: Form field name. The selected value is submitted under it. Without it the group stays out of the form data.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			description: "ColorSwatchGroup: Disable every item.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			description: "ColorSwatchGroup: Block form submission until an item is selected. Needs name.",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			description: "ColorSwatchGroup: Size of every swatch in the group.",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "shape",
			type: "enum",
			required: false,
			description: "ColorSwatchGroup: Outline of every swatch in the group.",
			enumValues: ["circle", "square"],
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Extra class names on the group.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "ColorSwatchGroup: Ref to the group. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Name of the group.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Id of a visible label that names the group.",
		},
		{
			name: "aria-describedby",
			type: "string",
			required: false,
			description: "ColorSwatchGroup: Id of hint or error text.",
		},
		{
			name: "aria-invalid",
			type: "boolean",
			required: false,
			description: "ColorSwatchGroup: Mark the group invalid.",
		},
		{
			name: "value",
			type: "string",
			required: true,
			description: "ColorSwatchItem: Value reported and submitted when selected.",
		},
		{
			name: "color",
			type: "string",
			required: true,
			description: "ColorSwatchItem: Any CSS color.",
		},
		{
			name: "label",
			type: "string",
			required: true,
			description:
				"ColorSwatchItem: Name of the color, read by screen readers and shown on hover.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			description: "ColorSwatchItem: Disable this item.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "ColorSwatchItem: Extra class names on the swatch.",
		},
	],
	variants: [
		{
			name: "size",
			description: "Swatch size",
			default: "md",
			values: [
				{
					value: "sm",
					description: "24 pixels",
					useWhen: "Dense rows, table cells and legends",
				},
				{
					value: "md",
					description: "32 pixels",
					useWhen: "Pickers in forms and settings",
				},
				{
					value: "lg",
					description: "40 pixels",
					useWhen: "Product colors and touch-first screens",
				},
			],
		},
		{
			name: "shape",
			description: "Swatch outline",
			default: "circle",
			values: [
				{
					value: "circle",
					description: "Round",
					useWhen: "Choosing a color, the common look for pickers",
				},
				{
					value: "square",
					description: "Rounded square",
					useWhen: "Palettes, or colors that sit beside other square tiles",
				},
			],
		},
	],
	slots: [
		{
			name: "children",
			description: "ColorSwatchItem elements inside ColorSwatchGroup",
			required: true,
			acceptedTypes: ["ColorSwatchItem"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "background", "ring"],
	examples: [
		{
			title: "Static swatch",
			description: "Shows one color with its name",
			code: "<div className=\"flex items-center gap-2\">\n  <ColorSwatch color=\"hsl(var(--chart-2))\" label=\"Teal\" size=\"sm\" />\n  <span className=\"text-sm\">Teal</span>\n</div>",
			composition: ["legend", "display"],
		},
		{
			title: "Label color picker",
			description: "A radio group that submits the chosen value",
			code: "<div className=\"grid gap-2\">\n  <span id=\"label-color\" className=\"text-sm font-medium\">Label color</span>\n  <ColorSwatchGroup aria-labelledby=\"label-color\" name=\"color\" defaultValue=\"teal\">\n    <ColorSwatchItem value=\"coral\" color=\"hsl(var(--chart-1))\" label=\"Coral\" />\n    <ColorSwatchItem value=\"teal\" color=\"hsl(var(--chart-2))\" label=\"Teal\" />\n    <ColorSwatchItem value=\"amber\" color=\"hsl(var(--chart-4))\" label=\"Amber\" />\n  </ColorSwatchGroup>\n</div>",
			composition: ["form", "radio"],
		},
		{
			title: "Product colors from data",
			description: "Controlled, with a sold-out color disabled",
			code: "<ColorSwatchGroup aria-label=\"Color\" size=\"lg\" value={color} onValueChange={setColor}>\n  {product.colors.map((option) => (\n    <ColorSwatchItem\n      key={option.id}\n      value={option.id}\n      color={option.css}\n      label={option.name}\n      disabled={!option.inStock}\n    />\n  ))}\n</ColorSwatchGroup>",
			composition: ["commerce", "product", "form"],
		},
	],
	ai: {
		whenToUse:
			"Use ColorSwatchGroup to pick one of a few set colors: product colors, label or calendar colors, theme accents. Use ColorSwatch alone to show a color next to text.",
		whenNotToUse:
			"Don't use for any color at all (use ColorPicker). Don't use for more than about 20 colors (use Combobox with names). Don't use a swatch as the only sign of status (use Badge with text).",
		commonMistakes: [
			"Passing a hex code as label. Use a name people say, such as Navy",
			"Using a ColorSwatchItem outside a ColorSwatchGroup, which throws",
			"Leaving the group without aria-label or aria-labelledby",
			"Showing the chosen color only by its mark. Print the name beside the group, many people cannot tell close colors apart",
		],
		antiPatterns: [
			{
				mistake: "Free choice of brand color with a long row of swatches",
				insteadUse: "color-picker",
				why: "A fixed set cannot hold every color; the picker takes any value.",
			},
			{
				mistake: "Swatches for choices that are not colors, such as size",
				insteadUse: "radio-group",
				why: "A painted circle says nothing about a size. Use labelled radios.",
			},
			{
				mistake: "Several swatches toggled at once",
				insteadUse: "toggle-group",
				why: "The group is single choice; toggles report each pressed state.",
			},
		],
		relatedComponents: ["color-picker", "radio-group", "toggle-group", "badge"],
		accessibilityNotes:
			"ColorSwatch has role=img named by label. The group is a role=radiogroup of native radio inputs: Tab enters at the selected color, arrow keys move and select (left and right follow the reading direction), and required works natively. The selected mark is a check in two opposite tones, so it shows on light and dark colors. Every size is at least 24 pixels.",
	},
	tags: ["color", "swatch", "palette", "radio", "picker", "form", "variant", "theme"],
};
