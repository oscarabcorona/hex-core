import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const popconfirmSchema: ComponentSchemaDefinition = {
	name: "popconfirm",
	displayName: "Popconfirm",
	description:
		"Small confirmation anchored to its trigger, with an async action, pending and error states, and focus return.",
	category: "component",
	subcategory: "overlay",
	props: [
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "The trigger: one focusable element that accepts a ref, usually a Button.",
		},
		{
			name: "title",
			type: "ReactNode",
			required: true,
			description: "The question, such as \"Archive this project?\".",
		},
		{
			name: "description",
			type: "ReactNode",
			required: false,
			description: "What happens on confirm.",
		},
		{
			name: "confirmLabel",
			type: "string",
			required: false,
			default: "Confirm",
			description: "Text of the confirm button. Name the action instead of \"OK\".",
		},
		{
			name: "cancelLabel",
			type: "string",
			required: false,
			default: "Cancel",
			description: "Text of the cancel button.",
		},
		{
			name: "variant",
			type: "enum",
			required: false,
			default: "default",
			description: "Look of the confirm button.",
			enumValues: ["default", "destructive"],
		},
		{
			name: "onConfirm",
			type: "function",
			required: true,
			description:
				"Runs on confirm. Return a promise to show a pending state until it settles. The popover closes on success and stays open with `errorMessage` on failure. Signature: () => void | Promise<unknown>.",
		},
		{
			name: "onCancel",
			type: "function",
			required: false,
			description:
				"Runs when the user cancels with the button, Escape or a click outside. Signature: () => void.",
		},
		{
			name: "onError",
			type: "function",
			required: false,
			description:
				"Receives what `onConfirm` threw or rejected with. Signature: (error: unknown) => void.",
		},
		{
			name: "errorMessage",
			type: "ReactNode",
			required: false,
			default: "That did not work. Try again.",
			description: "Shown when `onConfirm` fails.",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "Controlled open state.",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "Starting open state when uncontrolled.",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description:
				"Called when the popover opens or closes. Signature: (open: boolean) => void.",
		},
		{
			name: "side",
			type: "enum",
			required: false,
			default: "top",
			description: "Preferred side of the trigger.",
			enumValues: ["top", "right", "bottom", "left"],
		},
		{
			name: "align",
			type: "enum",
			required: false,
			default: "center",
			description: "Alignment along that side.",
			enumValues: ["start", "center", "end"],
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Extra class names on the popover panel.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the popover panel. Needs React 19.",
		},
	],
	variants: [
		{
			name: "variant",
			description: "Look of the confirm button",
			default: "default",
			values: [
				{
					value: "default",
					description: "Primary button",
					useWhen: "The action is safe or easy to undo, such as archive, publish or mark all as read",
				},
				{
					value: "destructive",
					description: "Destructive button",
					useWhen: "The action removes one small thing, such as a row, a tag or a member",
				},
			],
		},
	],
	slots: [
		{
			name: "children",
			description: "The trigger: one focusable element that accepts a ref",
			required: true,
			acceptedTypes: ["Button", "button"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-popover", "@radix-ui/react-slot", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["components/popover/popover", "primitives/button/button", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["popover", "popover-foreground", "muted-foreground", "primary", "primary-foreground", "destructive", "destructive-foreground", "background", "input", "accent", "ring"],
	examples: [
		{
			title: "Archive",
			description: "A question, one sentence of consequence and a named action",
			code: "<Popconfirm title=\"Archive this project?\" description=\"You can restore it at any time.\" confirmLabel=\"Archive\" onConfirm={() => {}}>\n  <Button variant=\"outline\">Archive project</Button>\n</Popconfirm>",
			composition: ["popover", "confirm"],
		},
		{
			title: "Remove a row",
			description: "Return the promise to get the pending and error states",
			code: "<Popconfirm\n  title={`Remove ${member.name}?`}\n  description=\"They lose access right away.\"\n  confirmLabel=\"Remove\"\n  variant=\"destructive\"\n  errorMessage=\"Could not remove the member. Try again.\"\n  onConfirm={() => removeMember(member.id)}\n>\n  <Button variant=\"ghost\" size=\"sm\">Remove</Button>\n</Popconfirm>",
			composition: ["table", "confirm", "destructive", "async"],
		},
	],
	ai: {
		whenToUse:
			"Use for a quick check before a small action with limited or reversible effect, close to the button that starts it: remove a row, archive, reset one setting.",
		whenNotToUse:
			"Use AlertDialog instead when the action cannot be undone and matters (delete an account, a project or a payment), affects many items, needs more than a sentence of explanation or typed confirmation, or must not be dismissed by a click outside: AlertDialog blocks the page, a popconfirm does not. If the action is easy to undo, skip the question and offer Undo in a toast (Sonner).",
		commonMistakes: [
			"Starting the request without returning its promise, so the popover closes at once and errors are lost",
			"Catching the error inside onConfirm. A swallowed error looks like success; let it reject and use onError",
			"Labels such as OK or Yes. Name the action",
			"Removing the trigger on success without moving focus. Focus has nowhere to return, so send it to the list or the next row",
		],
		antiPatterns: [
			{
				mistake: "Popconfirm for deleting an account or other permanent loss",
				insteadUse: "alert-dialog",
				why: "A light popover is easy to dismiss or confirm by habit. A blocking dialog fits the risk.",
			},
			{
				mistake: "A form inside the description",
				insteadUse: "popover",
				why: "The confirm flow has no form semantics. Compose Popover with a form.",
			},
			{
				mistake: "Asking before every reversible action",
				insteadUse: "sonner",
				why: "Constant questions get clicked away. Do it and offer Undo.",
			},
		],
		relatedComponents: ["alert-dialog", "popover", "button", "dialog", "sonner"],
		accessibilityNotes:
			"The panel is a dialog named by the title and described by the description. Focus starts on Cancel, Tab reaches Confirm, and Escape cancels. While pending both buttons are aria-disabled but keep focus, and dismissing is blocked. A failure is announced as an alert. Focus returns to the trigger on close.",
	},
	tags: ["confirm", "popover", "delete", "async", "overlay", "action", "destructive"],
};
