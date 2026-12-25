import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const phoneInputSchema: ComponentSchemaDefinition = {
	name: "phone-input",
	displayName: "Phone Input",
	description:
		"Country selector and phone number input that produce one E.164 value such as +442079460958. It formats the value but does not validate that the number is real.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled number in E.164 form, such as +442079460958, or an empty string.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			default: "",
			description: "Initial number in E.164 form for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called with the E.164 text on every change. It is not checked to be a real number: (value: string) => void",
		},
		{
			name: "onChange",
			type: "function",
			required: false,
			description:
				"The text input's own change event. Use onValueChange for the number: (event: ChangeEvent<HTMLInputElement>) => void",
		},
		{
			name: "country",
			type: "string",
			required: false,
			description: "Controlled country code, such as GB.",
		},
		{
			name: "defaultCountry",
			type: "string",
			required: false,
			description:
				"Country selected at first, when the value does not already decide it. Defaults to the first in the list.",
		},
		{
			name: "onCountryChange",
			type: "function",
			required: false,
			description:
				"Called with the code when the country changes, by choice or by a pasted number: (country: string) => void",
		},
		{
			name: "countries",
			type: "object",
			required: false,
			description:
				"Countries to offer: { code, name, dialCode, trunkPrefix? }[]. Defaults to PHONE_INPUT_COUNTRIES, a list of about 45 large markets.",
		},
		{
			name: "countryLabel",
			type: "string",
			required: false,
			default: "Country",
			description: "Accessible name of the country selector.",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. One E.164 value is submitted.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the number and the country selector.",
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
			name: "validationMessage",
			type: "string",
			required: false,
			default: "Enter a phone number.",
			description: "Browser validation text when required and the typed text gives no number.",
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
			description: "Ref to the number input. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["components/input-group/input-group", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["input", "background", "ring", "foreground", "muted-foreground", "destructive"],
	examples: [
		{
			title: "Mobile number",
			description: "Starts on the United Kingdom",
			code: '<PhoneInput aria-label="Mobile number" name="mobile" defaultCountry="GB" defaultValue="+442079460958" />',
			composition: ["form"],
		},
		{
			title: "Only the countries you serve",
			description: "Replace the built-in list",
			code: '<PhoneInput\n  aria-label="Contact phone"\n  countries={[\n    { code: "FJ", name: "Fiji", dialCode: "679" },\n    { code: "NZ", name: "New Zealand", dialCode: "64", trunkPrefix: "0" },\n  ]}\n/>',
			composition: ["form", "checkout"],
		},
		{
			title: "Controlled",
			description: "The value is ready to store or send to an SMS service",
			code: 'import { useState } from "react";\nimport { PhoneInput } from "@/components/ui/phone-input";\n\nexport function Example() {\n  const [phone, setPhone] = useState("");\n  return <PhoneInput aria-label="Phone" value={phone} onValueChange={setPhone} />;\n}',
			composition: ["form", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use to collect a phone number from people in more than one country, when the stored value must work for calls or text messages.",
		whenNotToUse:
			"Don't use as proof that a number is valid: it checks neither length nor existence. Don't use when every number has one national format (use MaskInput).",
		commonMistakes: [
			"Trusting the value without a check. Validate it on the server, or send a code to it",
			"Passing a national number as value. value must start with + and the calling code",
			"Assuming the built-in list covers every country. Pass countries when yours is missing; an unlisted number can still be typed with its + code",
			"Spreading a form library's field onto it. Its onChange gets the typed text, so pass value and onValueChange instead",
			"Reading the country from onCountryChange to build the number. The E.164 value already contains the calling code",
			"Leaving out trunkPrefix in a custom list. The 0 dialled inside the country then stays in the E.164 value",
		],
		antiPatterns: [
			{
				mistake: "Using PhoneInput to confirm that a person owns a number",
				insteadUse: "input-otp",
				why: "Only a code sent to the number proves that it is real and reachable.",
			},
			{
				mistake: "Using PhoneInput for an internal extension or a fixed national format",
				insteadUse: "mask-input",
				why: "A country selector adds a step that has only one answer.",
			},
		],
		relatedComponents: ["mask-input", "input-group", "basic-select", "field"],
		accessibilityNotes:
			'The country is a native select with its own name, so phones show their system picker, and it comes before the number in Tab order. The number input is type="tel" with autocomplete="tel", and an autofilled international number selects its country. Give the number a label. The short country text on the left is hidden from screen readers, because the select already says it.',
	},
	tags: ["phone", "telephone", "country code", "e164", "input"],
};
