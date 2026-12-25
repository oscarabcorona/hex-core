import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const searchFieldSchema: ComponentSchemaDefinition = {
	name: "search-field",
	displayName: "Search Field",
	description:
		"Search input with a leading icon and a clear button. Enter runs the search and Escape empties the field.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled query text.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			default: "",
			description: "Initial query text for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the new text on every change, and with an empty string when cleared: (value: string) => void",
		},
		{
			name: "onSearch",
			type: "function",
			required: false,
			description:
				"Called with the current text when Enter is pressed. A surrounding form still submits: (value: string) => void",
		},
		{
			name: "clearLabel",
			type: "string",
			required: false,
			default: "Clear search",
			description: "Accessible name of the clear button.",
		},
		{
			name: "placeholder",
			type: "string",
			required: false,
			description: "Hint shown while the input is empty. It does not replace a label.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name, such as q.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the input and hide the clear button.",
		},
		{
			name: "readOnly",
			type: "boolean",
			required: false,
			default: false,
			description: "Show the value but do not let it be changed.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name. Needed when no visible label is linked to the control.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes for the outer wrapper, for example a width.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the input. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["primitives/input/input", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"input",
		"background",
		"ring",
		"foreground",
		"muted-foreground",
		"accent",
		"accent-foreground",
		"destructive",
	],
	examples: [
		{
			title: "Search box",
			description: "Icon, clear button and a prefilled query",
			code: '<SearchField aria-label="Search orders" placeholder="Search orders" defaultValue="boots" />',
			composition: ["search"],
		},
		{
			title: "In a search form",
			description: "Works without client code of your own: Enter submits the form",
			code: '<form action="/search" role="search">\n  <SearchField aria-label="Search the site" name="q" placeholder="Search" />\n</form>',
			composition: ["search", "form"],
		},
		{
			title: "Filter a list while typing",
			description: "Controlled text narrows a list",
			code: 'import { useState } from "react";\nimport { SearchField } from "@/components/ui/search-field";\n\nconst people = ["Ada", "Grace", "Katherine"];\n\nexport function Example() {\n  const [query, setQuery] = useState("");\n  const shown = people.filter((name) => name.toLowerCase().includes(query.toLowerCase()));\n  return (\n    <>\n      <SearchField aria-label="Filter people" value={query} onValueChange={setQuery} />\n      <ul>{shown.map((name) => <li key={name}>{name}</li>)}</ul>\n    </>\n  );\n}',
			composition: ["search", "filter", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use to search or filter content shown elsewhere on the page or on a results page: a table filter, a site search, a list of files.",
		whenNotToUse:
			"Don't use when suggestions should appear under the input (use Autocomplete). Don't use to pick one item from a list (use Combobox). Don't use for a keyboard-first command palette (use Command).",
		commonMistakes: [
			"Using only a placeholder as the name. It disappears on typing, so also pass aria-label or a visible label",
			"Sending a request from onValueChange on every key. Delay it, or run the request from onSearch",
			"Handling Enter in both onSearch and the form submit handler, which runs the search twice",
			"Not saying how many results were found. Announce the count in a live region near the list",
		],
		antiPatterns: [
			{
				mistake: "Showing a hand-made popup of matches under a SearchField",
				insteadUse: "autocomplete",
				why: "Autocomplete already has the list roles, arrow keys and highlight that a popup needs.",
			},
			{
				mistake: "Using SearchField to choose one record as a form value",
				insteadUse: "combobox",
				why: "A form value must be one of the options, while search text can be anything.",
			},
		],
		relatedComponents: ["input", "autocomplete", "command", "combobox"],
		accessibilityNotes:
			'The input has role="searchbox". The clear button has a name, is reachable by Tab, and puts focus back in the input. Escape clears the text first; only a second Escape closes a surrounding dialog or popover. Wrap it in an element with role="search" when it searches the site.',
	},
	tags: ["search", "filter", "query", "clear", "input"],
};
