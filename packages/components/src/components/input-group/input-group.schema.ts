import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const inputGroupSchema: ComponentSchemaDefinition = {
	name: "input-group",
	displayName: "Input Group",
	description:
		"Input or textarea joined with text, icons or buttons inside one border, with a single shared focus ring.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "align",
			type: "enum",
			required: false,
			default: "start",
			description: "InputGroupAddon: side of the input, or a full row above or below it.",
			enumValues: ["start", "end", "block-start", "block-end"],
		},
		{
			name: "variant",
			type: "enum",
			required: false,
			default: "ghost",
			description: "InputGroupButton: Button variant.",
			enumValues: ["default", "destructive", "outline", "secondary", "ghost", "link"],
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			description:
				"InputGroupInput and InputGroupTextarea: accessible name when no visible label is linked.",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description:
				"InputGroupInput and InputGroupTextarea: disable the control and mute the whole group.",
		},
		{
			name: "aria-invalid",
			type: "boolean",
			required: false,
			description:
				"InputGroupInput and InputGroupTextarea: mark the control invalid, which also turns the group border red.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra CSS classes, accepted by every part.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "InputGroupButton only. Ref to the button. Needs React 19.",
		},
	],
	variants: [
		{
			name: "align",
			description: "Where an InputGroupAddon sits.",
			default: "start",
			values: [
				{
					value: "start",
					description: "Before the text, on the same line.",
					useWhen: "A prefix or icon that is read before the value, such as a currency sign.",
				},
				{
					value: "end",
					description: "After the text, on the same line.",
					useWhen: "A unit, a status or a small action that applies to the value.",
				},
				{
					value: "block-start",
					description: "A full-width row above the text.",
					useWhen: "A file name or formatting toolbar above a textarea.",
				},
				{
					value: "block-end",
					description: "A full-width row below the text.",
					useWhen: "A character count or a send button under a textarea.",
				},
			],
		},
	],
	slots: [
		{
			name: "InputGroupInput",
			description: "The text input. Use this or InputGroupTextarea.",
			required: false,
		},
		{
			name: "InputGroupTextarea",
			description: "The multi-line input.",
			required: false,
		},
		{
			name: "InputGroupAddon",
			description: "Holds text, icons or buttons on one side.",
			required: false,
		},
		{
			name: "InputGroupText",
			description: "Plain text inside an addon.",
			required: false,
		},
		{
			name: "InputGroupButton",
			description: "Compact Button inside an addon.",
			required: false,
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: [
			"primitives/button/button",
			"primitives/input/input",
			"primitives/textarea/textarea",
			"lib/utils",
		],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["input", "background", "ring", "foreground", "muted-foreground", "destructive"],
	examples: [
		{
			title: "Site address",
			description: "A fixed prefix that is not part of the value",
			code: '<InputGroup>\n  <InputGroupAddon>\n    <InputGroupText id="site-prefix">https://</InputGroupText>\n  </InputGroupAddon>\n  <InputGroupInput aria-label="Site address" aria-describedby="site-prefix" placeholder="example.com" />\n</InputGroup>',
			composition: ["form"],
		},
		{
			title: "Copy a link",
			description: "A button inside the border",
			code: '<InputGroup>\n  <InputGroupInput aria-label="Invite link" readOnly defaultValue="https://example.com/i/8Fq2" />\n  <InputGroupAddon align="end">\n    <InputGroupButton>Copy</InputGroupButton>\n  </InputGroupAddon>\n</InputGroup>',
			composition: ["form", "with-action"],
		},
		{
			title: "Textarea with a footer",
			description: "A full-width row below the text",
			code: '<InputGroup>\n  <InputGroupTextarea aria-label="Reply" placeholder="Write a reply" />\n  <InputGroupAddon align="block-end">\n    <InputGroupText>Markdown is supported</InputGroupText>\n    <InputGroupButton variant="default" className="ms-auto">Send</InputGroupButton>\n  </InputGroupAddon>\n</InputGroup>',
			composition: ["form", "with-action"],
		},
	],
	ai: {
		whenToUse:
			"Use when text, an icon or a small action belongs to one input: a currency sign, a unit, a URL prefix, a copy button, a toolbar under a textarea.",
		whenNotToUse:
			"Don't use for search (use SearchField), passwords (use PasswordField) or amounts with steppers (use NumberField), which have the behavior built in. Don't use for an AI chat box (use Composer).",
		commonMistakes: [
			"Using a plain Input inside instead of InputGroupInput. It draws a second border and focus ring",
			"Putting required information only in an addon. Link it with aria-describedby so it is read with the input",
			'Expecting the addon text to be part of the value. Add "https://" yourself when you read the input',
			"Giving an icon-only InputGroupButton no aria-label",
		],
		antiPatterns: [
			{
				mistake: "Building a search box from an icon, an input and a clear button",
				insteadUse: "search-field",
				why: "SearchField already clears on Escape, returns focus and has the searchbox role.",
			},
			{
				mistake: "Building a chat prompt with attachments and a send button from a textarea group",
				insteadUse: "composer",
				why: "Composer handles growing height, sending with Enter and the streaming state.",
			},
		],
		relatedComponents: ["input", "textarea", "button", "field", "search-field"],
		accessibilityNotes:
			'The wrapper has role="group"; the input inside still needs its own label. The focus ring is drawn on the group when the input has focus, and buttons keep their own ring. Clicking empty addon space focuses the input for pointer users. Addons are visually reordered, so write them in the order they should be read.',
	},
	tags: ["input group", "addon", "prefix", "suffix", "input", "textarea"],
};
