import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Meter. */
export const meterSchema: ComponentSchemaDefinition = {
	name: "meter",
	displayName: "Meter",
	category: "primitive",
	subcategory: "feedback",
	description: "Shows a measurement inside a known range, such as disk use or a score. Low, high and optimum bounds turn into zones that are named in words as well as color.",
	props: [
		{
			name: "value",
			type: "number",
			required: true,
			description: "Current measurement; clamped to the range",
		},
		{
			name: "min",
			type: "number",
			required: false,
			default: 0,
			description: "Lowest possible value",
		},
		{
			name: "max",
			type: "number",
			required: false,
			default: 100,
			description: "Highest possible value",
		},
		{
			name: "low",
			type: "number",
			required: false,
			description: "Upper edge of the low range",
		},
		{
			name: "high",
			type: "number",
			required: false,
			description: "Lower edge of the high range",
		},
		{
			name: "optimum",
			type: "number",
			required: false,
			description: "The best value. The range it falls in is good, the next one fair, the far one poor. Defaults to the midpoint",
		},
		{
			name: "label",
			type: "ReactNode",
			required: false,
			description: "Visible label, which also names the meter. Without it, pass aria-label",
		},
		{
			name: "showValue",
			type: "boolean",
			required: false,
			default: true,
			description: "Shows the formatted value",
		},
		{
			name: "format",
			type: "object",
			required: false,
			description: "Intl.NumberFormat options for the value. Defaults to the share of the range as a percentage",
		},
		{
			name: "locale",
			type: "string",
			required: false,
			description: "Locale for the value. Set it when server rendering",
		},
		{
			name: "zoneLabels",
			type: "object",
			required: false,
			default: {
				optimal: "Good",
				fair: "Fair",
				poor: "Poor",
			},
			description: "Text per zone: { optimal, fair, poor }. Used only when low or high is set",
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
	variants: [],
	slots: [
		{
			name: "label",
			description: "Visible label above the track",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "clsx", "tailwind-merge"],
		internal: ["lib/utils", "lib/chart-palette"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "muted-foreground", "background", "primary", "destructive", "chart-4"],
	examples: [
		{
			title: "Disk usage where low is good",
			description: "An optimum of 0 makes the low range good and the high range poor",
			code: '<Meter label="Disk usage" value={92} low={60} high={85} optimum={0} />',
			composition: ["dashboard", "status"],
		},
		{
			title: "Password strength where high is good",
			description: "Custom zone words",
			code: '<Meter\n  label="Password strength"\n  value={35}\n  low={40}\n  high={70}\n  optimum={100}\n  showValue={false}\n  zoneLabels={{ optimal: "Strong", fair: "Okay", poor: "Weak" }}\n/>',
			composition: ["form", "validation"],
		},
		{
			title: "Plain count",
			description: "No bounds, so no zone is named",
			code: '<Meter label="Seats used" value={18} max={25} format={{ style: "decimal" }} />',
			composition: ["settings", "billing"],
		},
	],
	ai: {
		whenToUse: "Use for a level inside a fixed range that can rise and fall: storage, quota, battery, password strength, score.",
		whenNotToUse: "Don't use for a task that moves toward done; use Progress or ProgressCircle. Don't use for a value the person sets; use Slider. Don't use for a trend over time; use LineChart from Chart.",
		commonMistakes: [
			"Leaving out optimum when low values are good; the midpoint is then treated as best",
			"Setting only a color to show a problem; set low and high, so the zone is also named in words",
			"Omitting both label and aria-label, which leaves the meter without a name",
			"Server rendering without a locale; the first paint uses en-US and may change after load",
		],
		antiPatterns: [
			{
				mistake: "Showing upload progress with Meter",
				insteadUse: "progress",
				why: "Progress has the progressbar role and moves in one direction. Meter announces a level.",
			},
			{
				mistake: "Letting people drag the level",
				insteadUse: "slider",
				why: "Meter is read-only. Slider has keyboard support and a form value.",
			},
		],
		relatedComponents: ["progress", "progress-circle", "slider", "chart"],
		accessibilityNotes: "Has the meter role with its range. The spoken value includes the zone, such as '92%, Poor', so the color is never the only signal. The label names the meter.",
	},
	tags: ["meter", "gauge", "level", "quota", "usage", "strength"],
};
