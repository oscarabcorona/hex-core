import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Copy Button. */
export const copyButtonSchema: ComponentSchemaDefinition = {
	name: "copy-button",
	displayName: "Copy Button",
	category: "primitive",
	subcategory: "actions",
	description: "Button that copies text to the clipboard, swaps its icon to confirm, and announces the result. Handles a refused or missing clipboard.",
	props: [
		{
			name: "value",
			type: "string",
			required: true,
			description: "Text written to the clipboard",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Copy",
			description: "Accessible name while the button is icon-only; ignored when children are set",
		},
		{
			name: "children",
			type: "ReactNode",
			required: false,
			description: "Visible text beside the icon",
		},
		{
			name: "copiedMessage",
			type: "string",
			required: false,
			default: "Copied to clipboard",
			description: "Announcement after a successful copy",
		},
		{
			name: "errorMessage",
			type: "string",
			required: false,
			default: "Copy failed",
			description: "Announcement after a failed copy",
		},
		{
			name: "resetDelay",
			type: "number",
			required: false,
			default: 2000,
			description: "Milliseconds the copied or failed state stays visible",
		},
		{
			name: "onCopied",
			type: "function",
			required: false,
			description: "Called after the text reaches the clipboard: (value: string) => void",
		},
		{
			name: "onCopyError",
			type: "function",
			required: false,
			description: "Called when the copy fails: (error: unknown) => void",
		},
		{
			name: "variant",
			type: "enum",
			required: false,
			default: "ghost",
			enumValues: ["default", "destructive", "outline", "secondary", "ghost", "link"],
			description: "Visual style, shared with Button",
		},
		{
			name: "size",
			type: "enum",
			required: false,
			enumValues: ["default", "sm", "lg", "icon"],
			description: "Size, shared with Button. Defaults to icon without children and default with them",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Prevents copying",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element. Needs React 19.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra classes, merged with the defaults",
		},
	],
	variants: [
		{
			name: "variant",
			description: "Visual style, shared with Button",
			values: [
				{
					value: "default",
					description: "Filled primary",
					useWhen: "copying is the main action on the surface",
				},
				{
					value: "destructive",
					description: "Filled destructive",
					useWhen: "almost never; only when the surrounding control row is destructive",
				},
				{
					value: "outline",
					description: "Bordered",
					useWhen: "the button has text and stands beside other bordered controls",
				},
				{
					value: "secondary",
					description: "Muted fill",
					useWhen: "copying is a secondary action next to a primary button",
				},
				{
					value: "ghost",
					description: "No fill until hover",
					useWhen: "an icon sits inside a field, code line or table row",
				},
				{
					value: "link",
					description: "Text only",
					useWhen: "the copy action belongs in a line of prose",
				},
			],
			default: "ghost",
		},
		{
			name: "size",
			description: "Size, shared with Button",
			values: [
				{
					value: "default",
					description: "Standard height with padding",
					useWhen: "the button has text in a normal form or toolbar",
				},
				{
					value: "sm",
					description: "Compact height",
					useWhen: "the button sits in a dense row or card footer",
				},
				{
					value: "lg",
					description: "Tall",
					useWhen: "the button stands alone as a call to action",
				},
				{
					value: "icon",
					description: "Square",
					useWhen: "the button shows only the icon",
				},
			],
			default: "icon",
		},
	],
	slots: [
		{
			name: "children",
			description: "Visible text beside the icon",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils", "primitives/button/button"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["foreground", "accent", "accent-foreground", "ring", "primary", "input", "background"],
	examples: [
		{
			title: "Copy a command",
			description: "Icon-only button beside a command",
			code: '<div className="flex items-center gap-2 rounded-md border px-3">\n  <code className="text-sm">npm install zod</code>\n  <CopyButton value="npm install zod" label="Copy install command" />\n</div>',
			composition: ["code", "icon-only"],
		},
		{
			title: "Copy a link with text",
			description: "Labeled button for a share panel",
			code: '<CopyButton value="https://example.com/invite/7f3a" variant="outline">\n  Copy invite link\n</CopyButton>',
			composition: ["share", "form-action"],
		},
		{
			title: "Offer a fallback when copying fails",
			description: "Selects the field so the person can copy by hand",
			code: '<CopyButton\n  value={apiKey}\n  label="Copy API key"\n  onCopyError={() => keyInputRef.current?.select()}\n/>',
			composition: ["form", "error-handling"],
		},
	],
	ai: {
		whenToUse: "Use to copy one known string: an install command, an API key, an invite link, an invoice number.",
		whenNotToUse: "Don't use inside a code sample; CodeBlock has its own copy button. Don't use to open the system share sheet; use a Button that calls the Web Share API.",
		commonMistakes: [
			"Leaving label as 'Copy' when a page has several copy buttons; name what each one copies",
			"Adding a toast for the same event; the button already shows and announces the result",
			"Expecting it to work on an insecure origin; browsers only expose the clipboard over HTTPS and localhost",
			"Passing an object as value; format it to a string first",
		],
		antiPatterns: [
			{
				mistake: "Placing a CopyButton over a code sample",
				insteadUse: "code-block",
				why: "CodeBlock already copies its source, so the page would have two buttons for one job.",
			},
			{
				mistake: "Using the copied state as an on and off switch",
				insteadUse: "toggle",
				why: "The state clears itself after a delay. Toggle keeps a pressed state and announces it.",
			},
		],
		relatedComponents: ["button", "code-block", "sonner", "input"],
		accessibilityNotes: "The accessible name never changes, so focus and voice control stay stable. The result goes to a polite live region beside the button, and copying twice announces twice. Success and failure use different icons, not only color.",
	},
	tags: ["copy", "clipboard", "button", "share", "code"],
};
