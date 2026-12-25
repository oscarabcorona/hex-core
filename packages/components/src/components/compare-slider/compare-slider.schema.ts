import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Compare Slider. */
export const compareSliderSchema: ComponentSchemaDefinition = {
	name: "compare-slider",
	displayName: "Compare Slider",
	category: "component",
	subcategory: "data-display",
	description: "Lays two versions over each other with a draggable divider, for before and after pictures. Works by pointer and keyboard, horizontally or vertically.",
	props: [
		{
			name: "before",
			type: "ReactNode",
			required: true,
			description: "Content of the first side: the start, or the top when vertical",
		},
		{
			name: "after",
			type: "ReactNode",
			required: true,
			description: "Content of the second side; it sets the size",
		},
		{
			name: "beforeLabel",
			type: "string",
			required: false,
			default: "Before",
			description: "Name of the first side, shown and announced",
		},
		{
			name: "afterLabel",
			type: "string",
			required: false,
			default: "After",
			description: "Name of the second side, shown and announced",
		},
		{
			name: "hideLabels",
			type: "boolean",
			required: false,
			default: false,
			description: "Hides the visible names; they are still announced",
		},
		{
			name: "value",
			type: "number",
			required: false,
			constraints: {
				min: 0,
				max: 100,
			},
			description: "Controlled divider position, from the start edge, or from the bottom edge when vertical",
		},
		{
			name: "defaultValue",
			type: "number",
			required: false,
			default: 50,
			constraints: {
				min: 0,
				max: 100,
			},
			description: "Initial position when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the next position: (value: number) => void",
		},
		{
			name: "step",
			type: "number",
			required: false,
			default: 1,
			description: "Distance of one arrow key press; Page Up and Page Down move ten times as far",
		},
		{
			name: "orientation",
			type: "enum",
			required: false,
			default: "horizontal",
			enumValues: ["horizontal", "vertical"],
			description: "Direction the divider travels",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Locks the divider",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Comparison position",
			description: "Accessible name of the slider",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element. Needs React 19.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra classes, merged with the defaults",
		},
	],
	variants: [
		{
			name: "orientation",
			description: "Direction the divider travels",
			default: "horizontal",
			values: [
				{
					value: "horizontal",
					description: "Side to side",
					useWhen: "most pictures, and anything wider than tall",
				},
				{
					value: "vertical",
					description: "Up and down",
					useWhen: "the difference runs from top to bottom, such as a skyline or a long page",
				},
			],
		},
	],
	slots: [
		{
			name: "before",
			description: "First version, usually an img",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "after",
			description: "Second version, the same size",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "ring"],
	examples: [
		{
			title: "Photo edit",
			description: "Two images of the same size",
			code: '<CompareSlider\n  className="aspect-video"\n  beforeLabel="Original"\n  afterLabel="Edited"\n  before={<img src="/photos/raw.jpg" alt="Street at dusk, underexposed" />}\n  after={<img src="/photos/edited.jpg" alt="The same street, brightened" />}\n/>',
			composition: ["marketing", "media"],
		},
		{
			title: "Any content",
			description: "Two colored panels, no image files needed",
			code: '<CompareSlider\n  className="h-40"\n  label="Compare the two themes"\n  beforeLabel="Muted"\n  afterLabel="Primary"\n  before={<div className="size-full bg-muted" />}\n  after={<div className="size-full bg-primary" />}\n/>',
			composition: ["demo", "design"],
		},
		{
			title: "Vertical and controlled",
			description: "The position lives in your state",
			code: '<CompareSlider\n  orientation="vertical"\n  value={position}\n  onValueChange={setPosition}\n  before={<img src="/maps/1990.png" alt="City map from 1990" />}\n  after={<img src="/maps/2020.png" alt="City map from 2020" />}\n/>',
			composition: ["controlled", "media"],
		},
	],
	ai: {
		whenToUse: "Use when two versions line up exactly and the difference is visual: photo edits, renovations, old and new maps, rendering changes.",
		whenNotToUse: "Don't use when the two pictures have a different crop or size; show them side by side in a Grid. Don't use to compare facts or prices; use CompareTable.",
		commonMistakes: [
			"Giving the two sides different sizes, so the parts do not line up",
			"Using the same alt text on both images; say what differs",
			"Putting links or buttons inside a side; pressing anywhere drags the divider",
			"Leaving the label as is when a page has several sliders",
		],
		antiPatterns: [
			{
				mistake: "Comparing plans or specifications with a divider",
				insteadUse: "compare-table",
				why: "Text cut by a divider cannot be read. CompareTable puts the values in rows.",
			},
			{
				mistake: "Using it to pick a number",
				insteadUse: "slider",
				why: "This has no form value. Slider does.",
			},
		],
		relatedComponents: ["slider", "compare-table", "lightbox", "grid"],
		accessibilityNotes: "The divider has the slider role with a name, a range and a spoken value such as '30% Original'. Arrow keys, Page Up, Page Down, Home and End move it, and left and right follow the reading direction. Both versions stay readable whatever the position, so describe the difference in their alt text.",
	},
	tags: ["compare", "before-after", "image", "divider", "slider"],
};
