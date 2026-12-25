import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const dataListSchema: ComponentSchemaDefinition = {
	name: "data-list",
	displayName: "Data List",
	description:
		"Label and value pairs in a real description list, side by side, stacked or in columns. Values wrap instead of being cut, so they copy whole.",
	category: "component",
	subcategory: "data-display",
	props: [
		{ name: "layout", type: "enum", required: false, default: "horizontal", description: "DataList only. Where the label sits and how pairs flow.", enumValues: ["horizontal", "vertical", "grid"] },
		{ name: "divided", type: "boolean", required: false, default: false, description: "DataList only. Lines between pairs. No effect on the grid layout." },
		{ name: "selectAll", type: "boolean", required: false, default: false, description: "DataListValue only. One click selects the whole value, for ids and keys." },
		{ name: "className", type: "string", required: false, description: "Every part. Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Every part. Ref to its element. Needs React 19." },
	],
	variants: [
		{
			name: "layout",
			description: "Where the label sits and how pairs flow.",
			values: [
				{ value: "horizontal", description: "Label beside the value, aligned across pairs.", useWhen: "a detail page or panel with room for two columns" },
				{ value: "vertical", description: "Label above the value.", useWhen: "narrow panels, or long values such as addresses" },
				{ value: "grid", description: "Stacked pairs in as many columns as fit.", useWhen: "many short values, such as a record summary" },
			],
			default: "horizontal",
		},
	],
	slots: [
		{ name: "DataListItem", description: "One pair. Holds one label and one or more values.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "DataListLabel", description: "Name of the value.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "DataListValue", description: "The value: text, a link, a badge.", required: true, acceptedTypes: ["ReactNode"] },
	],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground", "muted-foreground", "border"],
	examples: [
		{
			title: "Order details",
			description: "Labels beside values, with an id that selects in one click",
			code: '<DataList divided>\n  <DataListItem>\n    <DataListLabel>Order</DataListLabel>\n    <DataListValue selectAll>ord_8f2k1c90</DataListValue>\n  </DataListItem>\n  <DataListItem>\n    <DataListLabel>Status</DataListLabel>\n    <DataListValue><Badge variant="secondary">Paid</Badge></DataListValue>\n  </DataListItem>\n  <DataListItem>\n    <DataListLabel>Ship to</DataListLabel>\n    <DataListValue>14 Rue Oberkampf, 75011 Paris</DataListValue>\n  </DataListItem>\n</DataList>',
			composition: ["detail-page", "commerce"],
		},
		{
			title: "Summary grid",
			description: "Short values in as many columns as fit",
			code: '<DataList layout="grid">\n  <DataListItem>\n    <DataListLabel>Region</DataListLabel>\n    <DataListValue>Frankfurt</DataListValue>\n  </DataListItem>\n  <DataListItem>\n    <DataListLabel>Plan</DataListLabel>\n    <DataListValue>Team</DataListValue>\n  </DataListItem>\n  <DataListItem>\n    <DataListLabel>Seats</DataListLabel>\n    <DataListValue>12</DataListValue>\n  </DataListItem>\n</DataList>',
			composition: ["dashboard", "summary"],
		},
	],
	ai: {
		whenToUse:
			"Use for the fields of one record that people read: order details, account information, metadata, a review step before submitting.",
		whenNotToUse:
			"Don't use to compare several records (use table). Don't use for editable fields (use form). Don't use for headline figures with a trend (use stat). Don't use for rows with actions (use item).",
		commonMistakes: [
			"Putting a label and value straight in the list without the pair wrapper, which breaks the alignment",
			"Cutting long ids with an ellipsis: people copy them, so let them wrap",
			"Leaving a value empty: say None or Not set, so it does not look like an error",
		],
		antiPatterns: [
			{ mistake: "Repeating one list per record to compare records", insteadUse: "table", why: "A table lets people scan one field across records and announces its headers." },
			{ mistake: "Replacing values with inputs to edit them in place", insteadUse: "form", why: "Terms in a description list don't label inputs; form fields need real labels and errors." },
		],
		relatedComponents: ["table", "item", "stat", "card", "form"],
		accessibilityNotes:
			"Renders dl, dt and dd, with a div around each pair as HTML allows, so screen readers tie each value to its label. Several values can follow one label. Selecting a value in one click is a convenience for pointer users; add a copy button when copying is the main task.",
	},
	tags: ["data-list", "description-list", "key-value", "details", "metadata", "definition"],
};
