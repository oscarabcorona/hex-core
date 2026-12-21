import type { ComponentSchemaInput } from "@hex-core/registry";

export const usageMeterSchema: ComponentSchemaInput = {
	name: "usage-meter",
	displayName: "UsageMeter",
	description:
		"How much of a limit is used: money, credits, storage or seats. Shows both amounts, warns near the limit and says so in words. A full meter is bad news, unlike Progress.",
	category: "component",
	subcategory: "feedback",
	props: [
		{ name: "label", type: "string", required: true, description: "What is measured. Also the accessible name." },
		{ name: "value", type: "number", required: true, description: "Amount used so far." },
		{ name: "max", type: "number", required: true, description: "The limit. Zero counts as reached." },
		{ name: "valueText", type: "string", required: false, description: "value as it should read, e.g. '$3.20'. Defaults to the number." },
		{ name: "maxText", type: "string", required: false, description: "max as it should read, e.g. '$5.00'. Defaults to the number." },
		{ name: "ofLabel", type: "string", required: false, default: "of", description: "Word between the two amounts. Pass a translation when needed." },
		{ name: "warnAt", type: "number", required: false, default: 0.8, description: "Share of the limit (0–1) from which the meter warns.", constraints: { min: 0, max: 1 } },
		{ name: "warnLabel", type: "string", required: false, default: "Near the limit", description: "Text shown from warnAt up to the limit." },
		{ name: "limitLabel", type: "string", required: false, default: "Limit reached", description: "Text shown once the limit is reached." },
		{ name: "note", type: "ReactNode", required: false, description: "Line below the bar, e.g. what was saved or when the limit resets." },
	],
	tokensUsed: ["primary", "destructive", "secondary", "foreground", "muted-foreground"],
	examples: [
		{
			title: "Spend against a monthly cap",
			description: "Amounts as money, with a note below.",
			code: `import { UsageMeter } from "@hex-core/components";

<UsageMeter
  label="Spent this month"
  value={21.4}
  max={50}
  valueText="$21.40"
  maxText="$50.00"
  note="Resets on 1 June"
/>`,
			composition: ["billing", "limits", "dashboard"],
		},
	],
	ai: {
		whenToUse:
			"Use for a cap that should not be reached: spend, API credits, storage, seats, run minutes. Put it where the person can act on it, such as billing or a job's cost.",
		whenNotToUse:
			"Don't use for work moving to completion (use progress or stepper), for a single KPI with no limit (use app-stats), or for a value over time (use a chart).",
		commonMistakes: [
			"Passing a percentage as value with max in money — both use one unit.",
			"Formatting money with the default text — pass valueText and maxText so the currency shows.",
			"Hiding the amounts and showing only the bar — people decide on the number.",
		],
		relatedComponents: ["progress", "app-stats", "stepper"],
		accessibilityNotes:
			"Uses role='meter' with a text value such as '$45.00 of $50.00, Near the limit'. The warning is written out, not only a color change. It is not a live region: announce a reached limit with sonner or alert if the person must act.",
	},
	tags: ["meter", "usage", "cost", "limit", "budget", "quota", "billing"],
};
