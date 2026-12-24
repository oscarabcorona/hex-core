import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Progress Circle. */
export const progressCircleSchema: ComponentSchemaDefinition = {
	name: "progress-circle",
	displayName: "Progress Circle",
	category: "primitive",
	subcategory: "feedback",
	description: "Circular or semi-circular progress indicator with an optional center label. Shows a known amount or an unknown wait, and renders on the server.",
	props: [
		{
			name: "value",
			type: "number",
			required: false,
			description: "Amount completed, from 0 to max. Leave out or pass null when the amount is unknown",
		},
		{
			name: "max",
			type: "number",
			required: false,
			default: 100,
			description: "Value that means complete",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			default: "md",
			enumValues: ["sm", "md", "lg", "xl"],
			description: "Diameter",
		},
		{
			name: "shape",
			type: "enum",
			required: false,
			default: "circle",
			enumValues: ["circle", "semicircle"],
			description: "Full ring or upper half",
		},
		{
			name: "thickness",
			type: "number",
			required: false,
			default: 10,
			constraints: {
				min: 2,
				max: 30,
			},
			description: "Ring thickness in hundredths of the diameter",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Progress",
			description: "Accessible name; use aria-labelledby when a visible label exists",
		},
		{
			name: "valueText",
			type: "string",
			required: false,
			description: "Spoken form of the value, such as '3 of 8 files'. Defaults to the percentage",
		},
		{
			name: "children",
			type: "ReactNode",
			required: false,
			description: "Center label",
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
			name: "size",
			description: "Diameter",
			default: "md",
			values: [
				{
					value: "sm",
					description: "2.5rem",
					useWhen: "it sits in a table row or beside a file name, without a center label",
				},
				{
					value: "md",
					description: "4rem",
					useWhen: "it sits in a card and holds a short percentage",
				},
				{
					value: "lg",
					description: "6rem",
					useWhen: "it is the main figure of a card",
				},
				{
					value: "xl",
					description: "9rem",
					useWhen: "it leads a dashboard or an onboarding screen",
				},
			],
		},
		{
			name: "shape",
			description: "Full ring or upper half",
			default: "circle",
			values: [
				{
					value: "circle",
					description: "Full ring",
					useWhen: "for tasks that finish, and for unknown waits",
				},
				{
					value: "semicircle",
					description: "Upper half, like a gauge",
					useWhen: "height is limited, or the figure in the middle is what matters",
				},
			],
		},
	],
	slots: [
		{
			name: "children",
			description: "Center label, such as a percentage or a count",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "primary"],
	examples: [
		{
			title: "Percentage in the center",
			description: "Known progress with a visible label",
			code: '<ProgressCircle value={72} size="lg" label="Storage migration">\n  72%\n</ProgressCircle>',
			composition: ["status", "dashboard"],
		},
		{
			title: "Half ring with a count",
			description: "Steps done out of a total",
			code: '<ProgressCircle\n  value={6}\n  max={8}\n  size="xl"\n  shape="semicircle"\n  label="Onboarding steps"\n  valueText="6 of 8 steps"\n>\n  6/8\n</ProgressCircle>',
			composition: ["onboarding", "dashboard"],
		},
		{
			title: "Unknown wait",
			description: "No value, so the arc spins",
			code: '<ProgressCircle size="sm" label="Syncing files" />',
			composition: ["loading"],
		},
	],
	ai: {
		whenToUse: "Use for progress of one task where space is square: an upload in a list, a score in a card, a step count on a dashboard.",
		whenNotToUse: "Don't use for a wide area or several tasks in a column; use Progress, which is easier to compare. Don't use for a level that can go up and down, such as disk use; use Meter.",
		commonMistakes: [
			"Passing 0 while the amount is unknown; leave value out, so that it is announced as busy instead of 0%",
			"Leaving the label as 'Progress' when several appear on one page",
			"Putting text in the small size; it does not fit",
			"Showing 6/8 in the center without valueText; screen readers would hear 75%",
		],
		antiPatterns: [
			{
				mistake: "Comparing five tasks with five rings",
				insteadUse: "progress",
				why: "Lengths on a shared baseline compare at a glance. Angles in separate circles do not.",
			},
			{
				mistake: "Showing disk or quota use as progress",
				insteadUse: "meter",
				why: "A quota never completes. The meter role says that it is a level, and can say whether it is good.",
			},
			{
				mistake: "Showing how a whole splits into parts",
				insteadUse: "chart",
				why: "One ring shows one amount. PieChart shows several shares with a legend and a data table.",
			},
		],
		relatedComponents: ["progress", "meter", "loading", "skeleton", "chart"],
		accessibilityNotes: "Has the progressbar role with its range, value and a spoken text. An unknown amount has no value, as the ARIA pattern requires. The center label is not read separately, so give a spoken text when it says more than the percentage. The spinning stops under reduced motion, and the half ring fills from the right in right-to-left pages.",
	},
	tags: ["progress", "circle", "ring", "gauge", "spinner", "donut"],
};
