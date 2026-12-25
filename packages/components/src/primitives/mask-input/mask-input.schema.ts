import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const maskInputSchema: ComponentSchemaDefinition = {
	name: "mask-input",
	displayName: "Mask Input",
	description:
		"Text input that formats as you type against a fixed pattern such as (999) 999-9999. It reports the raw and the formatted text and keeps the caret in place.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "mask",
			type: "string",
			required: true,
			description:
				"The pattern. 9 is a digit, a is a letter and * is either; other characters are shown as is. Put a backslash before 9, a or * to show it literally.",
		},
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled raw value, without the mask's punctuation.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			default: "",
			description: "Initial raw value for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called on every change: (value: string, details: { formattedValue: string; complete: boolean }) => void",
		},
		{
			name: "submitValue",
			type: "enum",
			required: false,
			default: "raw",
			description: "Which text a form submits under name.",
			enumValues: ["raw", "formatted"],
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
			description: "Form field name.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the input.",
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
			description: "Extra CSS classes for the input.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the visible input. Needs React 19.",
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
			title: "Phone number with a fixed format",
			description: "Punctuation appears as the digits are typed",
			code: '<MaskInput mask="(999) 999-9999" aria-label="US phone" placeholder="(555) 010-0000" defaultValue="4155550123" />',
			composition: ["form"],
		},
		{
			title: "Letters and digits",
			description: "a takes a letter and 9 takes a digit",
			code: '<MaskInput mask="aa-9999" aria-label="Order code" placeholder="AB-1234" />',
			composition: ["form"],
		},
		{
			title: "Know when it is complete",
			description: "Use details.complete to enable the next step",
			code: 'import { useState } from "react";\nimport { Button } from "@/components/ui/button";\nimport { MaskInput } from "@/components/ui/mask-input";\n\nexport function Example() {\n  const [ready, setReady] = useState(false);\n  return (\n    <>\n      <MaskInput\n        mask="99/99"\n        aria-label="Expiry date"\n        placeholder="MM/YY"\n        onValueChange={(raw, details) => setReady(details.complete)}\n      />\n      <Button disabled={!ready}>Continue</Button>\n    </>\n  );\n}',
			composition: ["form", "checkout"],
		},
	],
	ai: {
		whenToUse:
			"Use for a value whose length and punctuation never vary: a card expiry, a tax number, a licence plate, a national phone format, an order code.",
		whenNotToUse:
			"Don't use for international phone numbers (use PhoneInput). Don't use for amounts (use NumberField), real dates (use DatePicker) or one-time codes (use InputOtp).",
		commonMistakes: [
			"Storing the formatted text and comparing it with raw text later. value and onValueChange use the raw text only",
			"Spreading a form library's field onto it. That stores the formatted text; pass value and onValueChange to store the raw one",
			"Treating complete as valid. It means every slot is filled, so 99/99 still accepts 77/88",
			'Forgetting to escape a literal 9 or a. In "+49 999" the 9 becomes a slot; write "+4\\\\9 999" in a JavaScript string',
			"Expecting a pasted +1 (415) 555-9876 to fill a mask without a country code. The mask cannot tell a country code from the number, so a paste with more characters than slots is refused and the text stays as it was. Put the code in the mask, or use PhoneInput",
			"Expecting a deletion to always shift the rest back. When the following characters would not fit the freed slot, as in aa-9999, nothing is lost: the character stays and the caret moves in front of it to type over",
			"Using a mask where some users have a longer or shorter value. They cannot type it at all",
		],
		antiPatterns: [
			{
				mistake: "Using a US phone mask for visitors from other countries",
				insteadUse: "phone-input",
				why: "Number length and grouping differ by country, so a fixed mask blocks valid numbers.",
			},
			{
				mistake: "Using a 99/99/9999 mask as the only way to choose a future date",
				insteadUse: "date-picker",
				why: "A calendar shows weekdays and prevents dates that do not exist.",
			},
		],
		relatedComponents: ["input", "phone-input", "input-otp", "number-field"],
		accessibilityNotes:
			"It stays a normal textbox, so give it a label and show the expected format in help text linked by aria-describedby, not only in the placeholder. Typed characters that do not fit are ignored without a message, and so is a paste that does not fit whole. Phones show a number pad when every slot is a digit.",
	},
	tags: ["mask", "format", "pattern", "phone", "expiry", "input"],
};
