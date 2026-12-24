import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const fieldsetSchema: ComponentSchemaDefinition = {
	name: "fieldset",
	displayName: "Fieldset",
	description:
		"Groups related fields under a shared legend and description, and can disable all of them at once.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable every control inside, including nested fieldsets.",
		},
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "A FieldsetLegend, an optional FieldsetDescription, and the fields.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes, accepted by every part.",
		},
	],
	variants: [],
	slots: [
		{
			name: "FieldsetLegend",
			description: "The visible name of the group.",
			required: true,
		},
		{
			name: "FieldsetDescription",
			description: "Help text for the whole group.",
			required: false,
		},
	],
	dependencies: {
		npm: ["@base-ui/react@~1.10.0", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "muted-foreground"],
	examples: [
		{
			title: "Billing address",
			description: "A legend, help text and two fields",
			code: '<Fieldset>\n  <FieldsetLegend>Billing address</FieldsetLegend>\n  <FieldsetDescription>It must match your card statement.</FieldsetDescription>\n  <Field name="street">\n    <FieldLabel>Street</FieldLabel>\n    <FieldControl autoComplete="billing street-address" />\n  </Field>\n  <Field name="city">\n    <FieldLabel>City</FieldLabel>\n    <FieldControl autoComplete="billing address-level2" />\n  </Field>\n</Fieldset>',
			composition: ["form", "checkout"],
		},
		{
			title: "Disabled as a whole",
			description: "One prop turns off every control inside",
			code: '<Fieldset disabled>\n  <FieldsetLegend>Shipping</FieldsetLegend>\n  <Field name="postcode">\n    <FieldLabel>Postcode</FieldLabel>\n    <FieldControl defaultValue="SW1A 1AA" />\n  </Field>\n</Fieldset>',
			composition: ["form"],
		},
	],
	ai: {
		whenToUse:
			"Use when several controls answer one question or only make sense together: an address, a date range, a set of notification settings.",
		whenNotToUse:
			"Don't use for a single control (use Field). Don't use only to draw a box around content (use Card).",
		commonMistakes: [
			"Leaving out FieldsetLegend. The group then has no name and adds noise for screen readers",
			'Repeating the legend in each label, such as "Billing address street". The legend is already read with the control',
			"Nesting several levels. People lose track of the group they are in",
			"Expecting disabled fields to be submitted. Browsers leave them out of the form data",
		],
		antiPatterns: [
			{
				mistake: "Wrapping one input in a Fieldset to give it a title",
				insteadUse: "field",
				why: "A single control needs a label tied to it, not a group name.",
			},
			{
				mistake: "Using Fieldset for visual grouping of read-only content",
				insteadUse: "card",
				why: "A group role with no controls inside is meaningless to assistive technology.",
			},
		],
		relatedComponents: ["field", "form", "radio-group", "card"],
		accessibilityNotes:
			'It renders a native fieldset, which has role="group" and is named by the legend and described by the description. The legend is linked by id rather than a legend element, so layout is predictable. Keep the legend short, because it is read when focus enters the group.',
	},
	tags: ["fieldset", "legend", "group", "form", "address"],
};
