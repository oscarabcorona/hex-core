import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const statSchema: ComponentSchemaDefinition = {
	name: "stat",
	displayName: "Stat",
	description:
		"A key figure with its label, a trend shown by arrow, word and color, and help text. A group lays several out in equal columns.",
	category: "component",
	subcategory: "data-display",
	props: [
		{ name: "variant", type: "enum", required: false, default: "default", description: "Stat only. Plain, or on a card surface.", enumValues: ["default", "card"] },
		{ name: "direction", type: "enum", required: true, description: "StatTrend only. Which way the figure moved; sets the arrow and the spoken word.", enumValues: ["up", "down", "flat"] },
		{ name: "sentiment", type: "enum", required: false, description: "StatTrend only. Whether the movement is good. Defaults to positive for up, negative for down, neutral for flat.", enumValues: ["positive", "negative", "neutral"] },
		{ name: "directionLabel", type: "string", required: false, description: "StatTrend only. Word for the direction. Defaults to Up, Down or No change; set it for other languages." },
		{ name: "aria-label", type: "string", required: false, description: "StatGroup only. Name of the group when no heading introduces it." },
		{ name: "children", type: "ReactNode", required: false, description: "Content of the part. For StatTrend, the size of the change, such as 12%." },
		{ name: "className", type: "string", required: false, description: "Every part. Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Every part. Ref to its element. Needs React 19." },
	],
	variants: [
		{
			name: "variant",
			description: "Surface behind the figure.",
			values: [
				{ value: "default", description: "No surface.", useWhen: "the figure sits in a card or header already" },
				{ value: "card", description: "Bordered card surface with padding.", useWhen: "a row of figures at the top of a dashboard" },
			],
			default: "default",
		},
		{
			name: "sentiment",
			description: "Color of the trend. Left out, it follows the direction.",
			values: [
				{ value: "positive", description: "Primary color.", useWhen: "the change is good, including a fall in errors or cost" },
				{ value: "negative", description: "Destructive color.", useWhen: "the change is bad, including a rise in errors or cost" },
				{ value: "neutral", description: "Muted color.", useWhen: "the change is neither good nor bad" },
			],
			default: "neutral",
		},
	],
	slots: [
		{ name: "StatLabel", description: "What the figure measures. Goes first.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "StatValue", description: "The figure.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "StatTrend", description: "How it changed.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "StatHelp", description: "Context, such as the period.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["card", "card-foreground", "foreground", "muted-foreground", "primary", "destructive"],
	examples: [
		{
			title: "Dashboard row",
			description: "Three figures, one where a fall is good news",
			code: '<StatGroup aria-label="This month">\n  <Stat variant="card">\n    <StatLabel>Revenue</StatLabel>\n    <StatValue>$48,200</StatValue>\n    <StatTrend direction="up">12%</StatTrend>\n    <StatHelp>Compared with February</StatHelp>\n  </Stat>\n  <Stat variant="card">\n    <StatLabel>Error rate</StatLabel>\n    <StatValue>0.4%</StatValue>\n    <StatTrend direction="down" sentiment="positive">0.2 points</StatTrend>\n    <StatHelp>Lower is better</StatHelp>\n  </Stat>\n  <Stat variant="card">\n    <StatLabel>Seats</StatLabel>\n    <StatValue>320</StatValue>\n    <StatTrend direction="flat" />\n    <StatHelp>Since the last renewal</StatHelp>\n  </Stat>\n</StatGroup>',
			composition: ["dashboard", "metrics", "kpi"],
		},
		{
			title: "Single figure",
			description: "A figure without a surface, for use inside a card",
			code: '<Stat>\n  <StatLabel>Storage used</StatLabel>\n  <StatValue>64 GB</StatValue>\n  <StatHelp>Of 100 GB in your plan</StatHelp>\n</Stat>',
			composition: ["card", "usage"],
		},
	],
	ai: {
		whenToUse:
			"Use for the few figures that matter most on a page: revenue, users, error rate, usage. Add a trend when the change matters and say what it is compared with.",
		whenNotToUse:
			"Don't use for a full row of figures from an array (use app-stats) or a marketing band (use marketing-stats). Don't use for ordinary fields of a record (use data-list). Don't use for a share of a limit (use progress).",
		commonMistakes: [
			"Leaving a rise in cost or errors in the good color: set the sentiment when lower is better",
			"A trend without a period: say what the change is compared with",
			"Typing a plus or minus sign as well as the direction, so it is read twice",
			"Showing more than about four figures in a row, so none stands out",
		],
		antiPatterns: [
			{ mistake: "Listing a record's fields as large figures", insteadUse: "data-list", why: "Large type is for the one or two numbers people came to see." },
			{ mistake: "Showing usage against a limit as a bare percentage", insteadUse: "progress", why: "Progress shows how much is left and exposes its value to assistive tech." },
		],
		relatedComponents: ["app-stats", "marketing-stats", "data-list", "card", "number-formatter", "count-up"],
		accessibilityNotes:
			"Each figure is a dl with the label as dt and the value, trend and help text as dd, so the value is read with its label. The trend is an arrow, a word and a color: the arrow is hidden from assistive tech and the word is read before the amount, as in Up 12%. Name the group with aria-label or aria-labelledby.",
	},
	tags: ["stat", "metric", "kpi", "trend", "dashboard", "figure"],
};
