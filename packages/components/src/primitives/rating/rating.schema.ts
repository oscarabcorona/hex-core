import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Rating. */
export const ratingSchema: ComponentSchemaDefinition = {
	name: "rating",
	displayName: "Rating",
	description: "Star rating that works as an input or as a read-only score. Supports half steps, clearing, and a custom symbol. A read-only rating is announced as one image, such as \"4.5 out of 5\".",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "number",
			required: false,
			description: "Controlled rating. 0 means no rating",
		},
		{
			name: "defaultValue",
			type: "number",
			required: false,
			default: 0,
			description: "Rating on first render when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the new rating, or 0 when cleared: (value: number) => void",
		},
		{
			name: "max",
			type: "number",
			required: false,
			default: 5,
			description: "Number of symbols, and the highest rating",
		},
		{
			name: "allowHalf",
			type: "boolean",
			required: false,
			default: false,
			description: "Allow half steps, such as 3.5",
		},
		{
			name: "readOnly",
			type: "boolean",
			required: false,
			default: false,
			description: "Show the rating as one image. Any fraction is drawn",
		},
		{
			name: "clearable",
			type: "boolean",
			required: false,
			default: false,
			description: "Let the user remove the rating by picking it again, or with Delete or Backspace",
		},
		{
			name: "icon",
			type: "ReactNode",
			required: false,
			description: "Symbol to repeat, as an SVG with stroke=\"currentColor\". Defaults to a star",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			default: "md",
			description: "Symbol size",
			enumValues: ["sm", "md", "lg"],
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. Without it the rating stays out of the form data",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the control",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a rating before the form can be submitted",
		},
		{
			name: "formatValue",
			type: "function",
			required: false,
			description: "Text announced for a rating, for translation: (value: number, max: number) => string",
		},
		{
			name: "clearHint",
			type: "string",
			required: false,
			default: "Press Delete to clear the rating.",
			description: "Hint read to screen reader users when clearable",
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
			description: "Ref to the root element. Needs React 19.",
		},
	],
	variants: [
		{
			name: "size",
			description: "Size of each symbol.",
			values: [
				{
					value: "sm",
					description: "24px symbols.",
					useWhen: "showing a read-only score inside a card, a table row or a review",
				},
				{
					value: "md",
					description: "32px symbols.",
					useWhen: "default for a rating input in a form",
				},
				{
					value: "lg",
					description: "48px symbols, so each half is a 24px target.",
					useWhen: "the user gives half steps, or the layout is mostly touch",
				},
			],
			default: "md",
		},
	],
	slots: [
		{
			name: "icon",
			description: "The repeated symbol",
			required: false,
			acceptedTypes: ["SVGElement"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["primary", "muted-foreground", "ring", "background", "destructive"],
	examples: [
		{
			title: "Give a rating",
			description: "Half steps, and clearable by picking the same rating again",
			code: "<Rating aria-label=\"Your rating\" name=\"rating\" defaultValue={3.5} allowHalf clearable size=\"lg\" />",
			composition: ["form", "reviews", "ratings"],
		},
		{
			title: "Show an average",
			description: "A read-only score beside the number of reviews",
			code: "<div className=\"flex items-center gap-2 text-sm\">\n  <Rating readOnly value={4.3} size=\"sm\" />\n  <span className=\"text-muted-foreground\">128 reviews</span>\n</div>",
			composition: ["reviews", "commerce", "read-only"],
		},
	],
	ai: {
		whenToUse: "Use to collect or show a score on a short scale: product reviews, satisfaction, content ratings. Set readOnly for averages, which draws any fraction such as 4.3.",
		whenNotToUse: "Don't use for a precise number or a wide range (use Slider or Input). Don't use for yes or no feedback (use a pair of Toggle buttons). Don't use for progress toward a goal (use Progress).",
		commonMistakes: [
			"Showing an average in an editable Rating: 4.3 matches no option, so nothing is selected. Set readOnly",
			"Leaving out aria-label on an editable rating, so the user hears \"3 out of 5\" without knowing of what",
			"Small symbols with allowHalf on touch screens: use size=\"lg\" so each half is 24px wide",
			"Treating 0 as a real score. It means no rating",
		],
		antiPatterns: [
			{
				mistake: "Using Rating for a value from 0 to 100",
				insteadUse: "slider",
				why: "A long row of symbols is hard to count and to hit. Slider gives fine steps and a readable value.",
			},
			{
				mistake: "Using Rating to show completion",
				insteadUse: "progress",
				why: "Stars read as an opinion. Progress is announced as a percentage of a task.",
			},
		],
		relatedComponents: ["slider", "radio-group", "progress", "commerce-reviews"],
		accessibilityNotes: "Editable: role=\"radiogroup\" with one native radio per step, each named like \"3.5 out of 5\". The arrow keys change the rating, and Delete or Backspace clears it when clearable, which a hint announces. Read-only: one role=\"img\" with the value as its name. Filled and outlined symbols differ in shape, not only color. Below size=\"lg\", half steps are narrower than 24px, and the keyboard is the alternative.",
	},
	tags: ["rating", "stars", "review", "score", "feedback", "form"],
};
