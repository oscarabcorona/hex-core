import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const actionBarSchema: ComponentSchemaDefinition = {
	name: "action-bar",
	displayName: "Action Bar",
	description:
		"Bar of bulk actions that appears once items are selected, with the count and a clear button. Announced politely, never takes focus.",
	category: "component",
	subcategory: "actions",
	props: [
		{
			name: "count",
			type: "number",
			required: true,
			description: "Number of selected items. The bar shows while it is above zero.",
		},
		{
			name: "onClear",
			type: "function",
			required: false,
			description:
				"Clears the selection. Called by the clear button, and by Escape inside the bar. Signature: () => void. Without it there is no clear button.",
		},
		{
			name: "position",
			type: "enum",
			required: false,
			default: "fixed",
			description: "Where the bar sits.",
			enumValues: ["fixed", "sticky", "static"],
		},
		{
			name: "formatCount",
			type: "function",
			required: false,
			description: "Builds the visible count text. Signature: (count: number) => string.",
		},
		{
			name: "announcement",
			type: "string",
			required: false,
			default: "Bulk actions available.",
			description: "Text read after the count when the bar appears.",
		},
		{
			name: "clearLabel",
			type: "string",
			required: false,
			default: "Clear selection",
			description: "Accessible name of the clear button.",
		},
		{
			name: "returnFocusRef",
			type: "object",
			required: false,
			description:
				"Ref to the element that gets focus when the bar goes away while focused and the element the user came from is gone too, such as a deleted row. Pass the list, with tabIndex -1.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			default: "Bulk actions",
			description: "Accessible name of the bar.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional CSS classes, merged last.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the bar. Null while nothing is selected. Needs React 19.",
		},
	],
	variants: [
		{
			name: "position",
			description: "Where the bar sits.",
			values: [
				{
					value: "fixed",
					description: "Centered at the bottom of the window.",
					useWhen: "the list fills the page and the bar must stay in view",
				},
				{
					value: "sticky",
					description: "Sticks to the bottom of its scroll container.",
					useWhen: "the list sits in its own panel or scroll area",
				},
				{
					value: "static",
					description: "In the normal flow.",
					useWhen: "the layout reserves a place for the bar, such as a table header",
				},
			],
			default: "fixed",
		},
	],
	slots: [
		{
			name: "children",
			description: "Action buttons for the selection.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["popover", "popover-foreground", "foreground", "ring"],
	examples: [
		{
			title: "Selected files",
			description: "Two actions and a clear button for three files.",
			code: '<ActionBar position="static" count={3} onClear={() => {}}>\n  <Button size="sm" variant="outline">Move</Button>\n  <Button size="sm" variant="destructive">Delete</Button>\n</ActionBar>',
			composition: ["selection", "bulk-action", "destructive"],
		},
		{
			title: "With a table",
			description: "Render it beside the list and pass the selection size.",
			code: '<ActionBar count={selectedIds.length} onClear={() => setSelectedIds([])}>\n  <Button size="sm" onClick={() => archive(selectedIds)}>Archive</Button>\n</ActionBar>',
			composition: ["table", "selection", "bulk-action"],
		},
	],
	ai: {
		whenToUse:
			"Use with a list, grid or table that supports selecting several items, to offer actions on all of them at once.",
		whenNotToUse:
			"Do not use for actions on a single item (use dropdown-menu in the row), for formatting controls that are always there (use toolbar), or for messages (use sonner).",
		commonMistakes: [
			"Rendering ActionBar only when something is selected: keep it mounted and pass count, or the announcement is lost",
			"Leaving out bottom padding on the list, so the fixed bar covers the last row",
			"Deleting the selected rows without returnFocusRef: the row the user came from is gone, so keyboard users continue from an invisible spot beside the bar",
			"Leaving out onClear, so users must unselect items one by one",
		],
		antiPatterns: [
			{
				mistake: "Showing a permanent bar of disabled actions",
				insteadUse: "toolbar",
				why: "A toolbar suits controls that always apply. This bar exists only while there is a selection.",
			},
			{
				mistake: "Using the bar for row-level actions",
				insteadUse: "dropdown-menu",
				why: "A menu on the row keeps the action next to the item it changes.",
			},
			{
				mistake: "Deleting many items straight from the bar",
				insteadUse: "alert-dialog",
				why: "Bulk deletes need a confirmation that names how many items will go.",
			},
		],
		relatedComponents: ["toolbar", "data-table", "checkbox", "dropdown-menu", "alert-dialog"],
		accessibilityNotes:
			"A status region announces the count without moving focus. The bar is a named group reached by Tab, so place it after the list in the DOM. Escape inside it clears the selection. If the bar goes away while focused, focus returns to the element it came from, else to returnFocusRef, else to the status region, so Tab goes on from the same place.",
	},
	tags: ["bulk-actions", "selection", "toolbar", "multi-select", "contextual"],
};
