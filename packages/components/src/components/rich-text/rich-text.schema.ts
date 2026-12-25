import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const richTextSchema: ComponentSchemaDefinition = {
	name: "rich-text",
	displayName: "RichText",
	description:
		"Rich text editor with a toolbar for bold, italic, strike, code, headings, lists, quotes, links, undo and redo. Gives HTML and JSON, works in forms, and has a read-only mode.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description: "The document as an HTML string or as RichTextJSON. Pass together with onValueChange to control it. Pass \"\" to clear it.",
		},
		{ name: "defaultValue", type: "object", required: false, default: "", description: "First document when uncontrolled, as an HTML string or as RichTextJSON." },
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called after every edit, never for changes made through `value`. Signature: (html: string, details: { json: RichTextJSON; text: string; isEmpty: boolean }) => unknown. With `value`, return false to refuse the edit: the editor takes it back. An edit that is only ignored stays in the editor. The HTML of an empty document is \"<p></p>\", so test details.isEmpty.",
		},
		{ name: "name", type: "string", required: false, description: "Form field name. The form gets the HTML, or an empty string when there is no text. A JSON document has no HTML until the editor has loaded: until then the browser holds the form back, and if loading fails the field is missing from the form data. A missing field means \"not changed\"." },
		{ name: "placeholder", type: "string", required: false, description: "Hint shown while the document is empty. Not a replacement for a label." },
		{ name: "readOnly", type: "boolean", required: false, default: false, description: "Shows the document without a toolbar and without editing. It can still be focused and copied." },
		{ name: "disabled", type: "boolean", required: false, default: false, description: "Turns the editor off and leaves it out of the form." },
		{ name: "required", type: "boolean", required: false, default: false, description: "Blocks the form until there is some text." },
		{
			name: "tools",
			type: "object",
			required: false,
			description:
				'Buttons to show: array of "bold" | "italic" | "strike" | "code" | "heading-1" | "heading-2" | "heading-3" | "bullet-list" | "ordered-list" | "blockquote" | "code-block" | "link" | "undo" | "redo". All of them by default, always in this order. An empty array hides the toolbar. It hides buttons only: shortcuts and pasted formatting still work.',
		},
		{ name: "toolbarLabel", type: "string", required: false, default: "Formatting", description: "Accessible name of the toolbar." },
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts for translation: tools ({ bold: \"Negrita\", ... } by tool), addLink, editLink, link, linkAddress, invalidLink, apply, removeLink, loading, failed. What a button shows as text, such as H1, is put before its name.",
		},
		{ name: "aria-label", type: "string", required: false, description: "Accessible name of the text box. Required unless aria-labelledby is set." },
		{ name: "aria-labelledby", type: "string", required: false, description: "Id of the visible label. A label's htmlFor can't point at the editor, because it is not a native field." },
		{ name: "aria-describedby", type: "string", required: false, description: "Id of the help or error text of the text box." },
		{ name: "aria-invalid", type: "boolean", required: false, description: "Marks the text box as invalid and turns the border red." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes on the root." },
		{ name: "ref", type: "object", required: false, description: "Ref to the root div. Needs React 19." },
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["@radix-ui/react-popover", "@radix-ui/react-slot", "@radix-ui/react-toolbar", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: [
			"lib/safe-url", "lib/utils",
			"primitives/button/button",
			"primitives/input/input",
			"components/popover/popover",
			"components/toolbar/toolbar",
		],
		peer: ["react", "react-dom"],
		heavyPeer: [
			{
				name: "@tiptap/react",
				version: "^3.0.0",
				reason: "The editor engine. Loaded in the browser on first render",
			},
			{
				name: "@tiptap/starter-kit",
				version: "^3.0.0",
				reason: "The formatting the toolbar offers: marks, headings, lists, links and history",
			},
			{
				name: "@tiptap/pm",
				version: "^3.0.0",
				reason: "The document model both packages are built on",
			},
		],
	},
	tokensUsed: ["background", "foreground", "input", "border", "ring", "muted-foreground", "primary", "destructive", "accent", "popover"],
	examples: [
		{
			title: "Uncontrolled editor",
			description: "Starts with some HTML and keeps its own state.",
			code: '<RichText\n  aria-label="Description"\n  placeholder="Describe the project"\n  defaultValue="<p>Ship the <strong>new editor</strong> on Tuesday.</p>"\n/>',
			composition: ["editor", "content"],
		},
		{
			title: "Controlled, saving HTML and JSON",
			description: "The cursor stays in place while the parent passes each change back.",
			code: 'const [html, setHtml] = useState("");\n<RichText\n  aria-label="Notes"\n  value={html}\n  onValueChange={(next, { json, isEmpty }) => {\n    setHtml(next);\n    saveDraft({ html: next, json, isEmpty });\n  }}\n/>',
			composition: ["editor", "controlled", "autosave"],
		},
		{
			title: "Inside a form",
			description: "Submits as an ordinary field, with a visible label and fewer buttons.",
			code: '<form action={publish}>\n  <Label id="body-label">Body</Label>\n  <RichText name="body" required aria-labelledby="body-label" tools={["bold", "italic", "bullet-list", "link"]} />\n  <Button type="submit">Publish</Button>\n</form>',
			composition: ["form", "field", "editor"],
		},
		{
			title: "Read-only document",
			description: "Shows a stored document with the same styles and no toolbar.",
			code: '<RichText aria-label="Published note" readOnly defaultValue="<p>This note is <strong>published</strong>.</p>" />',
			composition: ["content", "read-only"],
		},
	],
	ai: {
		whenToUse:
			"When people write formatted text that is stored and shown later: descriptions, notes, comments, announcements, email bodies. Install @tiptap/react, @tiptap/starter-kit and @tiptap/pm first.",
		whenNotToUse:
			"Use Textarea for text without formatting: it is far lighter. Use Composer for the message box of a chat. Use Markdown to show model output or stored Markdown. Use CodeBlock to show code. There are no tables, images, mentions or live collaboration here.",
		commonMistakes: [
			"Showing the submitted HTML to other users without sanitizing it on the server: the editor filters what is typed and pasted, but anyone can post any string to your endpoint",
			"Testing for html === \"\": an empty document is \"<p></p>\". Use details.isEmpty, or the form value, which is empty",
			"Reading a missing field on the server as an empty document: formData.get(name) is null when a JSON document could not load. Only an empty string means the user cleared it",
			"Limiting the text by not updating value: the editor keeps showing the edit. Return false from onValueChange to take it back",
			"Restoring an older version through value alone while edits are not passed back: a value equal to a recent edit is taken for a late echo. Change key too",
			"Passing value without onValueChange to set the first text: use defaultValue",
			"Pointing a label at it with htmlFor: give the label an id and use aria-labelledby",
			"Treating tools as a filter: people can still paste a heading when its button is hidden. Clean the HTML on the server if it is not allowed",
			"Rendering dozens of read-only editors in a list: each one starts an engine. Render the sanitized HTML instead",
		],
		antiPatterns: [
			{
				mistake: "Using it for a short comment that needs no formatting",
				insteadUse: "textarea",
				why: "The editor loads three packages and a toolbar for a feature nobody asked for. Textarea is native and instant.",
			},
			{
				mistake: "Using it as the input of a chat with an assistant",
				insteadUse: "composer",
				why: "Enter starts a new paragraph here, and models read plain text better than HTML. Composer sends on Enter and grows with the text.",
			},
			{
				mistake: "Using read-only mode to show a model's answer",
				insteadUse: "markdown",
				why: "Models write Markdown, which would show as plain asterisks. Markdown also handles text that is still streaming.",
			},
		],
		relatedComponents: ["textarea", "toolbar", "composer", "markdown", "form", "label"],
		accessibilityNotes:
			"The editor is a multi-line text box: name it with aria-label or aria-labelledby. The toolbar is one tab stop before the text, with arrow keys, Home and End between the buttons, and each toggle reports its pressed state. Enter or Space on a button leaves focus on the toolbar, and a click returns it to the text. Every formatting button has a keyboard shortcut. Tab leaves the editor, except inside a nested list, where it indents. The link panel is a popover that closes with Escape and returns focus. Loading is announced, and missing packages show an alert.",
	},
	tags: ["editor", "rich-text", "wysiwyg", "html", "content", "form", "toolbar"],
};
