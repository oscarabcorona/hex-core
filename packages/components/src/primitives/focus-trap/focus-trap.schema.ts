import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const focusTrapSchema: ComponentSchemaDefinition = {
	name: "focus-trap",
	displayName: "Focus Trap",
	description:
		"Keeps keyboard focus inside a container, sets where it starts, and returns it afterwards. Handles nested traps and children that come and go.",
	category: "primitive",
	subcategory: "overlay",
	props: [
		{
			name: "active",
			type: "boolean",
			required: false,
			default: true,
			description: "Whether focus is held inside. Turning it off releases and returns focus.",
		},
		{
			name: "initialFocus",
			type: "object",
			required: false,
			description:
				"Ref to the element to focus first. Without it: an autoFocus child, then the first tab stop, then the container.",
		},
		{
			name: "returnFocus",
			type: "boolean",
			required: false,
			default: true,
			description: "Give focus back to the element that had it before.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional CSS classes, merged last.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the container. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Content to keep focus in.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [],
	examples: [
		{
			title: "Inline editor",
			description: "Tab stays in the card until editing ends.",
			code: '<FocusTrap active role="group" aria-label="Shipping note" className="flex gap-2">\n  <Input aria-label="Note" defaultValue="Leave at the front desk" />\n  <Button>Save</Button>\n</FocusTrap>',
			composition: ["form", "inline-edit", "keyboard"],
		},
		{
			title: "Choose the first focus",
			description: "Start on the safe action instead of the first button.",
			code: 'function Confirm({ onDelete, onCancel }) {\n  const cancel = useRef(null);\n  return (\n    <FocusTrap initialFocus={cancel} role="group" aria-label="Confirm delete">\n      <Button variant="destructive" onClick={onDelete}>Delete</Button>\n      <Button ref={cancel} variant="outline" onClick={onCancel}>Cancel</Button>\n    </FocusTrap>\n  );\n}',
			composition: ["destructive", "confirm", "keyboard"],
		},
	],
	ai: {
		whenToUse:
			"Use when you build your own modal surface or a mode that must be finished or cancelled before moving on, such as an inline editor over a grid.",
		whenNotToUse:
			"Do not use for dialogs, sheets or drawers: dialog, sheet and drawer already trap focus. Do not trap focus in anything the user can ignore, such as a floating panel.",
		commonMistakes: [
			"Trapping focus without a visible way out or an Escape handler",
			"Leaving the container without a role and name, so screen readers do not say where focus went",
			"Keeping the trap mounted and active while its content is hidden",
		],
		antiPatterns: [
			{
				mistake: "Wrapping custom modal markup in a trap",
				insteadUse: "dialog",
				why: "Dialog also hides the page from screen readers, locks scroll and handles Escape.",
			},
			{
				mistake: "Trapping focus in a panel that sits beside the page",
				insteadUse: "floating-panel",
				why: "A non-modal panel must let Tab leave, or the page becomes unreachable.",
			},
		],
		relatedComponents: ["dialog", "sheet", "drawer", "portal", "tour"],
		accessibilityNotes:
			"Tab and Shift+Tab wrap inside. Only the innermost active trap is enforced. With no focusable children the container holds focus. It adds no role and no Escape key: supply both. Mouse and screen reader cursors can still leave, so make the rest of the page inert for a true modal.",
	},
	tags: ["focus", "keyboard", "modal", "accessibility", "trap"],
};
