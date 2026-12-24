import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const numberFormatterSchema: ComponentSchemaDefinition = {
	name: "number-formatter",
	displayName: "Number Formatter",
	description:
		"Formats a number for a locale as plain, currency, percent, compact, unit or bytes, with the same text on the server and in the browser.",
	category: "primitive",
	subcategory: "data-display",
	props: [
		{ name: "value", type: "number", required: true, description: "The number to show; bigint is accepted too. For percent, 0.25 is 25%. null, undefined, NaN and Infinity show the fallback." },
		{ name: "format", type: "enum", required: false, default: "number", description: "How to present the value.", enumValues: ["number", "currency", "percent", "compact", "unit", "bytes"] },
		{ name: "locale", type: "string", required: false, default: "en-US", description: "BCP 47 locale such as de-DE. Never read from the machine, so output matches everywhere." },
		{ name: "currency", type: "string", required: false, default: "USD", description: "ISO 4217 code for the currency format. An invalid code throws." },
		{ name: "unit", type: "string", required: false, description: "Intl unit such as kilometer or kilometer-per-hour for the unit format. Without it the value is a plain number." },
		{ name: "unitDisplay", type: "enum", required: false, default: "short", description: "Length of the unit name for the unit format.", enumValues: ["short", "narrow", "long"] },
		{ name: "minimumFractionDigits", type: "number", required: false, description: "Fewest decimals to show." },
		{ name: "maximumFractionDigits", type: "number", required: false, description: "Most decimals to keep; the rest are rounded." },
		{ name: "signDisplay", type: "enum", required: false, default: "auto", description: "When to show the sign.", enumValues: ["auto", "always", "exceptZero", "never"] },
		{ name: "binary", type: "boolean", required: false, default: false, description: "Bytes only. Count in steps of 1,024 (KiB) instead of 1,000 (kB)." },
		{ name: "fallback", type: "ReactNode", required: false, default: "—", description: "Shown when the value is missing or not finite." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the data element. Needs React 19." },
	],
	variants: [
		{
			name: "format",
			description: "How the value is presented.",
			values: [
				{ value: "number", description: "Grouped digits, such as 12,480.", useWhen: "counts and quantities" },
				{ value: "currency", description: "Symbol and the currency's decimals, such as $19.00.", useWhen: "prices, totals and balances" },
				{ value: "percent", description: "A fraction times 100, such as 25%.", useWhen: "shares and rates stored as fractions" },
				{ value: "compact", description: "Shortened, such as 1.2M.", useWhen: "tight space where the exact figure does not matter" },
				{ value: "unit", description: "With a measurement unit, such as 12 km.", useWhen: "distance, weight, speed or duration" },
				{ value: "bytes", description: "Scaled size, such as 1.5 MB.", useWhen: "file sizes and storage" },
			],
			default: "number",
		},
	],
	slots: [{ name: "fallback", description: "Shown in place of a missing number.", required: false, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: [],
	examples: [
		{
			title: "Price in euros",
			description: "German separators and symbol position",
			code: '<NumberFormatter value={1249.5} format="currency" currency="EUR" locale="de-DE" />',
			composition: ["price", "commerce"],
		},
		{
			title: "File size",
			description: "Bytes scaled to a readable unit",
			code: '<NumberFormatter value={1536000} format="bytes" />',
			composition: ["file", "upload"],
		},
		{
			title: "Signed change",
			description: "A percentage with its sign, one decimal kept",
			code: '<NumberFormatter\n  value={0.0834}\n  format="percent"\n  maximumFractionDigits={1}\n  signDisplay="exceptZero"\n/>',
			composition: ["dashboard", "metric"],
		},
	],
	ai: {
		whenToUse:
			"Use wherever a number is shown to people: prices, counts, rates, sizes and measurements. It gives the right separators for the locale and the same text in server and browser output.",
		whenNotToUse:
			"Don't use for numbers that are names, such as order ids, years and phone numbers: grouping would change them. Don't use to animate a number (use count-up). Don't use to edit a number (use input).",
		commonMistakes: [
			"Passing 25 for 25%: percent expects a fraction, so 25 shows as 2,500%",
			"Passing cents to currency: the value is in the main unit, so 1999 shows as $1,999.00",
			"Leaving the default en-US locale on a page in another language",
			"Changing the currency without converting the amount: only the symbol changes",
		],
		antiPatterns: [
			{ mistake: "Re-rendering a changing value many times a second to look animated", insteadUse: "count-up", why: "Count Up handles the timing and respects reduced motion." },
			{ mistake: "Placing formatted text in an input to edit it", insteadUse: "input", why: "Formatted text has separators and symbols that don't parse back to a number." },
		],
		relatedComponents: ["count-up", "stat", "data-list", "table"],
		accessibilityNotes:
			"Renders a data element with the raw number in its value attribute and the formatted text as content, which screen readers read. A compact figure such as 1.2M hides detail, so give the exact number nearby when it matters. The fallback dash may be skipped by screen readers; use words such as Not available when a missing number is important.",
	},
	tags: ["number", "currency", "percent", "bytes", "format", "intl", "locale", "price"],
};
