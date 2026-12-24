import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const overflowListSchema: ComponentSchemaDefinition = {
	name: "overflow-list",
	displayName: "Overflow List",
	description:
		"One row that shows as many children as fit and puts the rest behind a +N button that opens them in a popover.",
	category: "component",
	subcategory: "layout",
	props: [
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "The items, one per child. Give each a stable `key` when the list changes.",
		},
		{
			name: "overflowLabel",
			type: "function",
			required: false,
			description:
				"Accessible name of the \"+N\" button. Start it with the visible \"+N\". Signature: (count: number) => string.",
		},
		{
			name: "closeOnSelect",
			type: "boolean",
			required: false,
			default: true,
			description: "Close the \"+N\" panel after a click on a button or link inside it.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the row. Set the spacing here with a `gap-*` class.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the row. Needs React 19.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name of the list.",
		},
		{
			name: "aria-labelledby",
			type: "string",
			required: false,
			description: "Id of a visible label that names the list.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "The items in order of importance, one element per item",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-popover", "clsx", "tailwind-merge"],
		internal: ["components/popover/popover", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "accent", "accent-foreground", "popover", "popover-foreground", "ring"],
	examples: [
		{
			title: "Tags in a narrow column",
			description: "Most important first; the rest opens from the button",
			code: "<div className=\"w-56\">\n  <OverflowList aria-label=\"Labels\" className=\"gap-2\">\n    <Tag variant=\"secondary\">Design</Tag>\n    <Tag variant=\"secondary\">Research</Tag>\n    <Tag variant=\"secondary\">Accessibility</Tag>\n    <Tag variant=\"secondary\">Mobile</Tag>\n    <Tag variant=\"secondary\">Billing</Tag>\n  </OverflowList>\n</div>",
			composition: ["table", "tags"],
		},
		{
			title: "Actions that adapt",
			description: "Buttons keep working inside the panel, which closes after a click",
			code: "<OverflowList aria-label=\"Message actions\" overflowLabel={(count) => `+${count} actions`}>\n  <Button variant=\"outline\" size=\"sm\" onClick={reply}>Reply</Button>\n  <Button variant=\"outline\" size=\"sm\" onClick={forward}>Forward</Button>\n  <Button variant=\"outline\" size=\"sm\" onClick={archive}>Archive</Button>\n</OverflowList>",
			composition: ["toolbar", "actions"],
		},
	],
	ai: {
		whenToUse:
			"Use for a single row of similar items whose space varies: tags in a table cell, assignees, filter chips, secondary actions.",
		whenNotToUse:
			"Don't use when every item must stay visible (let a Cluster wrap). Don't use for a fixed set of commands (use Toolbar with DropdownMenu). Don't use for long lists (use ScrollArea or Table).",
		commonMistakes: [
			"Placing it in a parent that sizes to its content. The row takes the full width, so give the parent a width or min-w-0 in a flex row",
			"Putting the most important item last. Items are hidden from the end",
			"Ids or uncontrolled inputs inside items. An item in the panel is a second copy while the panel is open",
			"An overflowLabel that does not start with +N. Voice control users say what they see",
		],
		antiPatterns: [
			{
				mistake: "OverflowList for text that is a bit too long",
				insteadUse: "tooltip",
				why: "It hides whole items; for one long text truncate it and show the rest in a tooltip.",
			},
			{
				mistake: "Items that all have to be compared",
				insteadUse: "cluster",
				why: "Hidden items cannot be scanned; wrapping keeps them all in view.",
			},
			{
				mistake: "OverflowList as the main site navigation",
				insteadUse: "navigation-menu",
				why: "Destinations would come and go with the window width.",
			},
		],
		relatedComponents: ["cluster", "toolbar", "tag", "popover", "dropdown-menu", "scroll-area"],
		accessibilityNotes:
			"The items are a list; name it with aria-label. Items that do not fit are invisible and out of the tab order. The button is named +N more and opens a dialog holding a list, not an ARIA menu, because items can be any content. Escape or a choice closes it and returns focus to the button.",
	},
	tags: ["overflow", "responsive", "tags", "truncate", "more", "collapse", "row", "toolbar"],
};
