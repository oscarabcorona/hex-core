import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for AngleSlider. */
export const angleSliderSchema: ComponentSchemaDefinition = {
	name: "angle-slider",
	displayName: "AngleSlider",
	description: "Circular slider for a direction or rotation from 0 to 359 degrees. Drag the dial or use the keyboard; it wraps around at the top.",
	category: "primitive",
	subcategory: "input",
	props: [
		{
			name: "value",
			type: "number",
			required: false,
			description: "Controlled angle in degrees. 0 is at the top and angles grow clockwise",
		},
		{
			name: "defaultValue",
			type: "number",
			required: false,
			default: 0,
			description: "Angle on first render when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called on every change, including while dragging: (value: number) => void",
		},
		{
			name: "onValueCommit",
			type: "function",
			required: false,
			description: "Called once when a drag ends or a key changes the angle: (value: number) => void",
		},
		{
			name: "step",
			type: "number",
			required: false,
			default: 1,
			description: "Degrees per arrow key press, and the grid that dragging snaps to",
		},
		{
			name: "largeStep",
			type: "number",
			required: false,
			default: 15,
			description: "Degrees per Page Up, Page Down or Shift + arrow",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			default: "md",
			description: "Diameter of the dial",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. The angle is submitted under it",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the control",
		},
		{
			name: "formatValue",
			type: "function",
			required: false,
			description: "Text shown in the center and announced: (value: number) => string",
		},
		{
			name: "children",
			type: "ReactNode",
			required: false,
			description: "Replaces the text in the center of the dial",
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
			description: "Ref to the slider element. Needs React 19.",
		},
	],
	variants: [
		{
			name: "size",
			description: "Diameter of the dial.",
			values: [
				{
					value: "sm",
					description: "64px dial.",
					useWhen: "the dial sits in a compact inspector panel",
				},
				{
					value: "md",
					description: "96px dial.",
					useWhen: "default for forms and settings",
				},
				{
					value: "lg",
					description: "144px dial.",
					useWhen: "the angle is the main control on screen, or single-degree precision by drag matters",
				},
			],
			default: "md",
		},
	],
	slots: [
		{
			name: "children",
			description: "Center content that replaces the angle text",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "input", "primary", "ring", "destructive"],
	examples: [
		{
			title: "Gradient angle",
			description: "A dial that snaps to 5 degrees",
			code: "<AngleSlider aria-label=\"Gradient angle\" defaultValue={135} step={5} />",
			composition: ["editor", "form"],
		},
		{
			title: "Compass direction",
			description: "Eight directions with a word announced for each",
			code: "<AngleSlider\n  aria-label=\"Wind direction\"\n  name=\"wind\"\n  defaultValue={90}\n  step={45}\n  size=\"lg\"\n  formatValue={(value) => [\"N\", \"NE\", \"E\", \"SE\", \"S\", \"SW\", \"W\", \"NW\"][value / 45] ?? String(value)}\n/>",
			composition: ["form", "settings"],
		},
	],
	ai: {
		whenToUse: "Use for a value that is really a direction: gradient angle, image rotation, shadow or wind direction. The dial shows where the angle points, and it wraps from 359 back to 0.",
		whenNotToUse: "Don't use for a value with a start and an end, such as volume or price (use Slider). Don't use when an exact typed number matters most (use Input with type number, or show one beside the dial).",
		commonMistakes: [
			"Reading 0 as pointing right. Here 0 is up and angles grow clockwise, like CSS gradients",
			"Saving to a server in onValueChange, which fires on every drag move. Use onValueCommit",
			"Leaving out aria-label or aria-labelledby: a slider has no name of its own",
			"A step that does not divide 360 evenly, which makes the last step before the top shorter",
		],
		antiPatterns: [
			{
				mistake: "Using AngleSlider as a decorative volume knob",
				insteadUse: "slider",
				why: "A dial that wraps lets the user jump from the highest value to the lowest. Slider stops at both ends.",
			},
			{
				mistake: "Using AngleSlider to show a percentage",
				insteadUse: "progress",
				why: "A dial with a handle invites dragging. Progress is announced as a read-only share.",
			},
		],
		relatedComponents: ["slider", "color-picker", "input"],
		accessibilityNotes: "One role=\"slider\" element with aria-valuemin 0, aria-valuemax 359, aria-valuenow and an aria-valuetext such as \"45°\". Arrow keys move by step, Page Up, Page Down and Shift + arrow by largeStep, Home goes to 0 and End to the last step. Needs aria-label or aria-labelledby. Dragging is never the only way to set a value.",
	},
	tags: ["angle", "rotation", "dial", "knob", "degrees", "slider", "gradient"],
};
