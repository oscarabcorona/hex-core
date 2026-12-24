import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const floatingPanelSchema: ComponentSchemaDefinition = {
	name: "floating-panel",
	displayName: "Floating Panel",
	description:
		"Window that floats over the page without blocking it. Move, resize and minimize it by pointer or keyboard; it always stays in view.",
	category: "component",
	subcategory: "overlay",
	props: [
		{
			name: "title",
			type: "ReactNode",
			required: true,
			description: "Heading in the title bar. It names the panel.",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "Open state, when controlled.",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "Whether the panel starts open.",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description:
				"Called when the panel asks to open or close. Signature: (open: boolean) => void.",
		},
		{
			name: "bounds",
			type: "object",
			required: false,
			description: "Position and size in pixels, when controlled: { x, y, width, height }.",
		},
		{
			name: "defaultBounds",
			type: "object",
			required: false,
			default: {
				x: 24,
				y: 24,
				width: 360,
				height: 280,
			},
			description: "Starting position and size: { x, y, width, height }.",
		},
		{
			name: "onBoundsChange",
			type: "function",
			required: false,
			description: "Called while the panel is moved or resized. Signature: (bounds) => void.",
		},
		{
			name: "minimized",
			type: "boolean",
			required: false,
			description: "Minimized state, when controlled.",
		},
		{
			name: "defaultMinimized",
			type: "boolean",
			required: false,
			default: false,
			description: "Whether the panel starts minimized.",
		},
		{
			name: "onMinimizedChange",
			type: "function",
			required: false,
			description:
				"Called when it is minimized or restored. Signature: (minimized: boolean) => void.",
		},
		{
			name: "minWidth",
			type: "number",
			required: false,
			default: 200,
			description: "Smallest width in pixels.",
		},
		{
			name: "minHeight",
			type: "number",
			required: false,
			default: 120,
			description: "Smallest height in pixels.",
		},
		{
			name: "resizable",
			type: "boolean",
			required: false,
			default: true,
			description: "Whether the panel can be resized.",
		},
		{
			name: "boundary",
			type: "object",
			required: false,
			description:
				"Ref to a positioned element to stay inside and render into. Defaults to the window.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description: "Replacement texts for the controls: { move, resize, minimize, close, hint }.",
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
			description: "Ref to the panel. Null while closed. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "title",
			description: "Title bar text.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "children",
			description: "Panel content. It stays mounted while minimized.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["primitives/portal/portal", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"popover",
		"popover-foreground",
		"border",
		"accent",
		"accent-foreground",
		"muted-foreground",
		"ring",
	],
	examples: [
		{
			title: "Notes window",
			description: "Starts open at a fixed place and size.",
			code: '<FloatingPanel title="Call notes" defaultOpen defaultBounds={{ x: 40, y: 40, width: 320, height: 200 }}>\n  <p>Send the comparison sheet before Friday.</p>\n</FloatingPanel>',
			composition: ["notes", "window"],
		},
		{
			title: "Opened from a button",
			description: "Focus moves in on open and back on close.",
			code: 'function Inspector() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button onClick={() => setOpen(true)}>Inspect</Button>\n      <FloatingPanel title="Inspector" open={open} onOpenChange={setOpen}>\n        <p>Status: healthy</p>\n      </FloatingPanel>\n    </>\n  );\n}',
			composition: ["button", "window", "inspector"],
		},
	],
	ai: {
		whenToUse:
			"Use for a tool people keep open while working on the page behind it: notes, an inspector, a call window, a find box.",
		whenNotToUse:
			"Do not use when the user must answer first (use dialog), for details tied to one element (use popover), or on phones, where there is no room to move it (use drawer). Inside a modal dialog it only works with boundary set to the dialog's content.",
		commonMistakes: [
			"Opening several panels at the same default position, so they hide each other",
			"Storing bounds without a boundary check of your own data: pass them as defaultBounds and the panel fits them to the window",
			"Opening it from a modal dialog without boundary: the dialog blocks everything outside of it, so the panel can't be clicked or focused. Pass a ref to DialogContent as boundary",
			"Using boundary with an element that is not positioned, so the panel is placed against something else",
		],
		antiPatterns: [
			{
				mistake: "Asking for a confirmation in it",
				insteadUse: "alert-dialog",
				why: "A panel can be ignored. A decision that blocks work needs a modal.",
			},
			{
				mistake: "Splitting the screen into fixed areas with panels",
				insteadUse: "resizable",
				why: "Resizable panes share the space, so nothing covers anything.",
			},
			{
				mistake: "Showing a small form anchored to a button",
				insteadUse: "popover",
				why: "Popover stays attached to its trigger and closes on an outside click.",
			},
		],
		relatedComponents: ["dialog", "popover", "resizable", "sheet", "drawer"],
		accessibilityNotes:
			"A non-modal dialog named by its title: Tab can leave it. The move and resize handles are buttons that respond to arrow keys, with Shift for larger steps. Escape closes it. Opening it from a control moves focus in, and closing returns it; a panel open from the start leaves focus alone, and on close returns it to the element the user tabbed in from. If the user clicked straight into it there is no such element: move focus yourself in onOpenChange when that matters. Content that overflows becomes a named, focusable scroll region. Inside a dialog, Escape closes the panel first.",
	},
	tags: ["window", "draggable", "resizable", "non-modal", "minimize", "picture-in-picture"],
};
