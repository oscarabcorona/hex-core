import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for SignaturePad. */
export const signaturePadSchema: ComponentSchemaDefinition = {
	name: "signature-pad",
	displayName: "Signature Pad",
	description:
		"A place to sign by finger, pen or mouse, or by typing the name. Undo of the last line, clear, and a signature kept as data that scales and exports to SVG and PNG. It can belong to a value such as a total, and asks to sign again when that value changes.",
	category: "component",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "object",
			required: false,
			description:
				"Controlled signature, or null when not signed: { type: \"drawn\", strokes, width, height, signedFor? } or { type: \"typed\", text, signedFor? }",
		},
		{
			name: "defaultValue",
			type: "object",
			required: false,
			description: "Signature on first render when uncontrolled",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description:
				"Called after each line, letter, undo and clear, with null when not signed: (value: Signature | null) => void",
		},
		{
			name: "signedFor",
			type: "string",
			required: false,
			description:
				"What the signature is for, such as a total or a version: string or number. It is stored in the signature. When it changes, the pad asks to sign again and the form cannot be sent",
		},
		{
			name: "defaultMethod",
			type: "enum",
			required: false,
			default: "draw",
			description: "Which way to sign is shown first",
			enumValues: ["draw", "type"],
		},
		{
			name: "ratio",
			type: "number",
			required: false,
			default: 2.5,
			description: "Width of the drawing area divided by its height",
		},
		{
			name: "name",
			type: "string",
			required: false,
			description: "Form field name. The signature is submitted under it as JSON",
		},
		{
			name: "required",
			type: "boolean",
			required: false,
			default: false,
			description: "Require a signature before the form can be submitted",
		},
		{
			name: "error",
			type: "ReactNode",
			required: false,
			description: "Message under the pad, which also marks it as wrong",
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Disable the pad",
		},
		{
			name: "readOnly",
			type: "boolean",
			required: false,
			default: false,
			description: "Show the signature without a way to change it",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Replacement texts, for translation: pad, method, draw, type, placeholder, name, empty, keyboardHint, drawn, undo, clear, signAgain, stale, required",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			default: "Signature",
			description: "Accessible name, when there is no visible label to point aria-labelledby at",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional class names. The pad fills its container up to max-w-lg, which a class here can change",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element. Needs React 19.",
		},
	],
	variants: [],
	slots: [],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "primitives/input/input", "primitives/segmented-control/segmented-control", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "input", "muted-foreground", "destructive", "primary", "ring"],
	examples: [
		{
			title: "Sign a total",
			description: "The form cannot be sent without a signature, or after the total has changed",
			code: "<SignaturePad aria-label=\"Signature\" name=\"signature\" required signedFor={120} />",
			composition: ["form", "approval", "checkout"],
		},
		{
			title: "Show a stored signature",
			description: "Read-only, at any size",
			code: "<SignaturePad readOnly value={{ type: \"typed\", text: \"Alex Doe\" }} className=\"max-w-xs\" />",
			composition: ["receipt", "read-only"],
		},
		{
			title: "Make a file",
			description: "SVG as text, PNG as a Blob",
			code: `const svg = signatureToSvg(signature);
const png = await signatureToPng(signature, { width: 800 });`,
			composition: ["export", "file"],
		},
	],
	ai: {
		whenToUse:
			"Use where a person confirms something by signing: a delivery, an agreement, an estimate. Set signedFor to what is agreed on, so that a later change asks for a new signature.",
		whenNotToUse:
			"Don't use when a simple yes is enough (use Checkbox), or for free drawing with colors and an eraser. It records a mark and not who made it, so it is no proof of identity.",
		commonMistakes: [
			"Leaving out signedFor when the total, the text or the version can still change: an old signature then stands under new terms",
			"Trusting the form alone: compare signature.signedFor with the real value on the server too, since the browser can send anything",
			"Passing an object or a new value on each render as signedFor. Use a number or a string, such as a version or a hash of the text",
			"Giving signatureToPng a CSS variable as color: a canvas cannot read it. Leave color out for black",
			"Passing undefined for \"not signed\" when controlled: that makes the pad uncontrolled. Pass null",
		],
		relatedComponents: ["input", "checkbox", "field", "segmented-control"],
		accessibilityNotes:
			"A group with a choice between Draw and Type. Type is a normal text field, and is the way for keyboard, switch and screen reader users. The drawing is one image, named as signed or not. The text that asks to sign again is in a live region. Undo and Clear stay focusable when there is nothing to undo. The page does not scroll while a finger is on the drawing area, so leave room beside it on a phone.",
	},
	tags: ["signature", "sign", "form", "drawing", "approval", "contract"],
};
