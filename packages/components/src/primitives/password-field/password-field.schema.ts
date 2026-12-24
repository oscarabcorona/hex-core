import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const passwordFieldSchema: ComponentSchemaDefinition = {
	name: "password-field",
	displayName: "Password Field",
	description:
		"Password input with a show and hide toggle, a slot for a strength meter, and the right autofill hint for sign-in or sign-up. It hides the text again on submit.",
	category: "primitive",
	subcategory: "forms",
	props: [
		{
			name: "value",
			type: "string",
			required: false,
			description: "Controlled password text.",
		},
		{
			name: "defaultValue",
			type: "string",
			required: false,
			description: "Initial password text for uncontrolled usage.",
		},
		{
			name: "onValueChange",
			type: "function",
			required: false,
			description: "Called with the new text on every change: (value: string) => void",
		},
		{
			name: "autoComplete",
			type: "enum",
			required: false,
			default: "current-password",
			description:
				"What a password manager should do: fill the saved password, or offer a new one.",
			enumValues: ["current-password", "new-password", "one-time-code", "off"],
		},
		{
			name: "revealed",
			type: "boolean",
			required: false,
			description: "Controlled visibility of the text.",
		},
		{
			name: "defaultRevealed",
			type: "boolean",
			required: false,
			default: false,
			description: "Initial visibility for uncontrolled usage.",
		},
		{
			name: "onRevealedChange",
			type: "function",
			required: false,
			description:
				"Called when the text is shown or hidden, including the automatic hide on submit: (revealed: boolean) => void",
		},
		{
			name: "toggleLabel",
			type: "string",
			required: false,
			default: "Show password",
			description: "Accessible name of the toggle. Keep it the same in both states.",
		},
		{
			name: "strength",
			type: "ReactNode",
			required: false,
			description: "Strength meter or rules, shown under the input and announced as they change.",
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
			description: "Disable the input and the toggle.",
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
			title: "Sign in",
			description: "Lets a password manager fill the saved password",
			code: '<PasswordField aria-label="Password" name="password" autoComplete="current-password" required />',
			composition: ["auth", "sign-in"],
		},
		{
			title: "Sign up with rules",
			description: "Offers a generated password and describes the rules",
			code: '<PasswordField\n  aria-label="New password"\n  name="password"\n  autoComplete="new-password"\n  strength="Use 12 characters or more."\n/>',
			composition: ["auth", "sign-up"],
		},
		{
			title: "Strength from your own check",
			description: "The strength slot takes any content",
			code: 'import { useState } from "react";\nimport { PasswordField } from "@/components/ui/password-field";\n\nexport function Example() {\n  const [password, setPassword] = useState("");\n  const strength = password.length >= 12 ? "Strong enough" : `${12 - password.length} more characters`;\n  return (\n    <PasswordField\n      aria-label="New password"\n      autoComplete="new-password"\n      value={password}\n      onValueChange={setPassword}\n      strength={strength}\n    />\n  );\n}',
			composition: ["auth", "sign-up", "controlled"],
		},
	],
	ai: {
		whenToUse:
			"Use wherever a person types a password or other long secret: sign-in, sign-up, change password, confirm a risky action. The toggle helps people check what they typed on a phone.",
		whenNotToUse:
			"Don't use for one-time codes of a fixed length (use InputOtp). Don't use to show an existing secret such as an API key that is only copied (use InputGroup with a copy button).",
		commonMistakes: [
			'Leaving autoComplete on its default in a sign-up form. Set "new-password" so the browser offers to generate one',
			'Changing toggleLabel to "Hide password" when shown. The pressed state is already announced, so the label would say the opposite',
			"Asking for the password twice as well as offering the toggle. Seeing the text already solves the typing mistake",
			"Showing strength with color alone. Put the result in words inside the strength slot",
		],
		antiPatterns: [
			{
				mistake: "Using PasswordField for a six-digit verification code",
				insteadUse: "input-otp",
				why: "A code needs one box per digit and autofill from a text message, not hiding.",
			},
			{
				mistake: "Using PasswordField for an API key the user only copies",
				insteadUse: "copy-button",
				why: "The value is not typed, so an input invites edits. Show it masked as text with a copy button.",
			},
		],
		relatedComponents: ["input", "field", "input-otp", "progress"],
		accessibilityNotes:
			"The toggle is a real button with aria-pressed, reachable by Tab after the input. The strength content is tied to the input with aria-describedby and is a polite live region, so keep it short. Give the field a label.",
	},
	tags: ["password", "secret", "sign-in", "sign-up", "toggle", "input"],
};
