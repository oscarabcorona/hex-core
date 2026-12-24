import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const autocompleteSchema: ComponentSchemaDefinition = {
	name: "autocomplete",
	displayName: "Autocomplete",
	description:
		"Text input that suggests completions but accepts anything. The value is the text itself, unlike Combobox, whose value must be one of the options.",
	category: "component",
	subcategory: "input",
	props: [
		{
			name: "suggestions",
			type: "object",
			required: true,
			description:
				"Suggestions to offer: strings, or { value: string, description?: string, disabled?: boolean }. Values must be unique.",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled input text.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			default: "",
			description: "Initial input text for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the text whenever it changes, by typing, choosing or clearing: (value: string) => void",
		},
		{
			name: "onSuggestionSelect",
			type: "function",
			required: false,
			description:
				"Called with the suggestion the user picked from the list: (suggestion: AutocompleteSuggestion) => void",
		},
		{
			name: "filter",
			type: "enum",
			required: false,
			default: "contains",
			description: "How typed text narrows the list. Use none when a server already filtered it.",
			enumValues: ["contains", "startsWith", "none"],
		},
		{
			name: "openOnClick",
			type: "boolean",
			required: false,
			default: false,
			description: "Open the list when the empty input is clicked, before any typing.",
		},
		{
			name: "autoHighlight",
			type: "boolean",
			required: false,
			default: false,
			description: "Highlight the first match while typing, so Enter picks it.",
		},
		{
			name: "emptyText",
			type: "string",
			required: false,
			description: "Text shown when nothing matches. Without it the list just closes.",
		},
		{
			name: "clearLabel",
			type: "string",
			required: false,
			default: "Clear",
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
			description: "Form field name. The text is submitted.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the input and the clear button.",
		},
		{
			name: "readOnly",
			type: "boolean",
			required: false,
			default: false,
			description: "Show the value but do not let it be changed.",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a value before the form can be submitted.",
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
		npm: ["@base-ui/react@~1.10.0", "@radix-ui/react-popover", "clsx", "tailwind-merge"],
		internal: ["primitives/input/input", "components/popover/popover", "lib/utils"],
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
		"popover",
		"popover-foreground",
	],
	examples: [
		{
			title: "City",
			description: "Suggests from a fixed list but accepts other text",
			code: '<Autocomplete\n  aria-label="City"\n  placeholder="Type a city"\n  suggestions={["Lima", "Lisbon", "London", "Los Angeles", "Oslo"]}\n/>',
			composition: ["form"],
		},
		{
			title: "With descriptions",
			description: "A second line tells similar entries apart",
			code: '<Autocomplete\n  aria-label="Airport"\n  openOnClick\n  suggestions={[\n    { value: "LHR", description: "London Heathrow" },\n    { value: "LGW", description: "London Gatwick" },\n    { value: "LIS", description: "Lisbon" },\n  ]}\n/>',
			composition: ["form", "search"],
		},
		{
			title: "Suggestions from a server",
			description: "Turn local filtering off and pass what the server returned",
			code: 'import { useEffect, useState } from "react";\nimport { Autocomplete } from "@/components/ui/autocomplete";\n\nexport function Example() {\n  const [query, setQuery] = useState("");\n  const [results, setResults] = useState<string[]>([]);\n  useEffect(() => {\n    const controller = new AbortController();\n    const timer = setTimeout(async () => {\n      try {\n        const response = await fetch(`/api/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal });\n        setResults(await response.json());\n      } catch {\n        if (!controller.signal.aborted) setResults([]);\n      }\n    }, 200);\n    return () => {\n      clearTimeout(timer);\n      controller.abort();\n    };\n  }, [query]);\n  return (\n    <Autocomplete aria-label="Search" filter="none" value={query} onValueChange={setQuery} suggestions={results} />\n  );\n}',
			composition: ["search", "async", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use when the answer is free text and suggestions only save typing: a city, a job title, a tag, a search query, an email subject.",
		whenNotToUse:
			"Don't use when the value must be one of the options (use Combobox), or when several values are chosen (use MultiCombobox). Don't use for a short fixed list (use Select).",
		commonMistakes: [
			"Expecting an id back. The value is the text, so use onSuggestionSelect to look up the record",
			"Assuming the text is in the list. Any text can be submitted, so check it on the server",
			"Filtering on the server and leaving filter on contains. Results that match by meaning are then hidden; set filter to none",
			"Passing two suggestions with the same value. They share a key, so tell them apart in the value itself",
		],
		antiPatterns: [
			{
				mistake: "Using Autocomplete to pick a record such as a customer or a country code",
				insteadUse: "combobox",
				why: "Combobox guarantees that the value is one of the options; free text can match nothing.",
			},
			{
				mistake: "Running app commands from the suggestion list",
				insteadUse: "command",
				why: "Command is built for actions, groups and shortcuts, not for a text value.",
			},
		],
		relatedComponents: ["combobox", "search-field", "multi-combobox", "command"],
		accessibilityNotes:
			'The input has role="combobox" with a listbox popup. Up and Down move the highlight while focus stays in the input, Enter picks, and Escape closes the list and keeps the text. Without autoHighlight, Enter on typed text submits the form as usual. The clear button is named and reachable by Tab while the list is closed. Give the input a label.',
	},
	tags: ["autocomplete", "typeahead", "suggestions", "search", "input"],
};
