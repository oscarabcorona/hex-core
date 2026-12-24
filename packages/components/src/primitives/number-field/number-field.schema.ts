import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const numberFieldSchema: ComponentSchemaDefinition = {
	name: "number-field",
	displayName: "Number Field",
	description:
		"Number input with stepper buttons, min, max and step, and locale-aware formatting such as currency or percent. The value is a number, never a string.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "number",
			required: false,
			description: "Controlled number, or null when the field is empty.",
		},
		{
			name: "defaultValue",
			type: "number",
			required: false,
			description: "Initial number for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the parsed number on every change, or null when emptied: (value: number | null) => void",
		},
		{
			name: "onValueCommit",
			type: "function",
			required: false,
			description:
				"Called when an edit is finished: on blur, on a key step, or when a stepper is released: (value: number | null) => void",
		},
		{
			name: "min",
			type: "number",
			required: false,
			description: "Smallest allowed value. Home jumps to it, and typed text clamps to it on blur.",
		},
		{
			name: "max",
			type: "number",
			required: false,
			description: "Largest allowed value. End jumps to it, and typed text clamps to it on blur.",
		},
		{
			name: "step",
			type: "number",
			required: false,
			default: 1,
			description: "Amount added or removed by the stepper buttons and the up and down arrow keys.",
		},
		{
			name: "largeStep",
			type: "number",
			required: false,
			default: 10,
			description: "Amount added or removed by Page Up, Page Down and Shift with an arrow key.",
		},
		{
			name: "formatOptions",
			type: "object",
			required: false,
			description: 'Intl.NumberFormat options, such as { style: "currency", currency: "EUR" }.',
		},
		{
			name: "locale",
			type: "string",
			required: false,
			description:
				"BCP 47 locale used to format and parse, such as de-DE. Defaults to the runtime's locale, so set it when rendering on a server.",
		},
		{
			name: "incrementLabel",
			type: "string",
			required: false,
			default: "Increase",
			description: "Accessible name of the plus button.",
		},
		{
			name: "decrementLabel",
			type: "string",
			required: false,
			default: "Decrease",
			description: "Accessible name of the minus button.",
		},
		{
			name: "hideSteppers",
			type: "boolean",
			required: false,
			default: false,
			description: "Hide the stepper buttons. The keyboard steps keep working.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. The plain, unformatted number is submitted.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the input and both buttons.",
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
			description: "Ref to the text input. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "clsx", "tailwind-merge"],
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
			title: "Seat count",
			description: "A bounded whole number",
			code: '<NumberField aria-label="Seats" min={1} max={50} defaultValue={5} />',
			composition: ["form"],
		},
		{
			title: "Currency",
			description: "Formatted as euros while the value stays a plain number",
			code: '<NumberField\n  aria-label="Budget"\n  locale="de-DE"\n  formatOptions={{ style: "currency", currency: "EUR" }}\n  step={50}\n  defaultValue={1200}\n/>',
			composition: ["form", "checkout"],
		},
		{
			title: "Controlled",
			description: "Empty is null, not zero",
			code: 'import { useState } from "react";\nimport { NumberField } from "@/components/ui/number-field";\n\nexport function Example() {\n  const [quantity, setQuantity] = useState<number | null>(1);\n  return <NumberField aria-label="Quantity" min={1} value={quantity} onValueChange={setQuantity} />;\n}',
			composition: ["form", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use for amounts a person counts or measures: quantity, price, weight, percentage, duration. It fits when small steps up or down are common or the number needs currency, unit or grouping format.",
		whenNotToUse:
			"Don't use for digits that are not a quantity, such as card numbers, postal codes or PINs (use MaskInput or InputOtp). Don't use when a rough position in a range matters more than the exact number (use Slider).",
		commonMistakes: [
			"Treating null as 0. An emptied field reports null, so decide what empty means before doing arithmetic",
			"Formatting a percentage as 25 instead of 0.25. The Intl percent style multiplies by 100, so step is usually 0.01",
			"Leaving locale unset in server-rendered pages. The server's locale can differ from the visitor's, and the text changes after load",
			"Expecting onValueChange to clamp while typing. Text clamps to min and max on blur, so use onValueCommit for the final number",
		],
		antiPatterns: [
			{
				mistake: "Using NumberField for a card number, postal code or phone number",
				insteadUse: "mask-input",
				why: "Those are strings of digits: stepping makes no sense and leading zeros would be lost.",
			},
			{
				mistake: "Using NumberField to pick a rough level such as volume or opacity",
				insteadUse: "slider",
				why: "Dragging to a position is faster when the exact number does not matter.",
			},
		],
		relatedComponents: ["input", "slider", "mask-input", "field"],
		accessibilityNotes:
			'The input has role="spinbutton" with aria-valuenow, aria-valuemin, aria-valuemax and the formatted text as aria-valuetext. Arrow keys step, Page Up and Page Down take the large step, Home and End jump to min and max. The stepper buttons are named but skipped by Tab, because the keys do the same. Give the field a label.',
	},
	tags: ["number", "stepper", "quantity", "currency", "spinbutton", "input"],
};
