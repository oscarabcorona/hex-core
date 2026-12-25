import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const floatingActionButtonSchema: ComponentSchemaDefinition = {
	name: "floating-action-button",
	displayName: "Floating Action Button",
	description:
		"Round button for a screen's main action, pinned to a corner, or a speed dial that opens a short menu of labelled actions.",
	category: "component",
	subcategory: "actions",
	props: [
		{
			name: "icon",
			type: "ReactNode",
			required: true,
			description:
				"Icon in the button. In FloatingActionMenu it turns 45 degrees while open, so a plus becomes a cross. Also accepted by FloatingActionMenuItem.",
		},
		{
			name: "label",
			type: "string",
			required: true,
			description: "Name of the action: the accessible name, and the visible text when extended.",
		},
		{
			name: "extended",
			type: "boolean",
			required: false,
			default: false,
			description: "Show the label next to the icon.",
		},
		{
			name: "position",
			type: "enum",
			required: false,
			default: "bottom-end",
			description: "Corner of the window, or static for the normal flow.",
			enumValues: ["bottom-end", "bottom-start", "static"],
		},
		{
			name: "size",
			type: "enum",
			required: false,
			default: "default",
			description: "Button size.",
			enumValues: ["default", "sm"],
		},
		{
			name: "disabled",
			type: "boolean",
			required: false,
			default: false,
			description: "Make the button or menu item unavailable.",
		},
		{
			name: "onClick",
			type: "function",
			required: false,
			description: "On FloatingActionButton: runs the action. Signature: (event) => void.",
		},
		{
			name: "open",
			type: "boolean",
			required: false,
			description: "On FloatingActionMenu: open state, when controlled.",
		},
		{
			name: "defaultOpen",
			type: "boolean",
			required: false,
			default: false,
			description: "On FloatingActionMenu: whether it starts open.",
		},
		{
			name: "onOpenChange",
			type: "function",
			required: false,
			description:
				"On FloatingActionMenu: called when it opens or closes. Signature: (open: boolean) => void.",
		},
		{
			name: "onSelect",
			type: "function",
			required: false,
			description:
				"On FloatingActionMenuItem: called when the action is chosen. Signature: () => void.",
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
			description: "Ref to the button or menu item. Needs React 19.",
		},
	],
	variants: [
		{
			name: "position",
			description: "Where the button sits.",
			values: [
				{
					value: "bottom-end",
					description: "Bottom corner at the end of the reading direction.",
					useWhen: "the usual place, reachable by thumb on phones",
				},
				{
					value: "bottom-start",
					description: "Bottom corner at the start of the reading direction.",
					useWhen: "the end corner is taken, for example by a chat widget",
				},
				{
					value: "static",
					description: "In the normal flow.",
					useWhen: "your own layout places the button",
				},
			],
			default: "bottom-end",
		},
		{
			name: "size",
			description: "Button size.",
			values: [
				{
					value: "default",
					description: "56px high.",
					useWhen: "the main action of a screen",
				},
				{
					value: "sm",
					description: "40px high.",
					useWhen: "space is tight or the button sits inside a panel",
				},
			],
			default: "default",
		},
	],
	slots: [
		{
			name: "icon",
			description: "Icon of the button or menu item.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "children",
			description:
				"On FloatingActionMenu: FloatingActionMenuItem entries. On an item: its visible label.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "components/dropdown-menu/dropdown-menu", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"primary",
		"primary-foreground",
		"popover",
		"popover-foreground",
		"accent",
		"accent-foreground",
		"ring",
	],
	examples: [
		{
			title: "Single action",
			description: "One main action, named by its label.",
			code: '<FloatingActionButton\n  label="Compose"\n  extended\n  position="static"\n  icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 5v14M5 12h14" /></svg>}\n/>',
			composition: ["button", "primary-action"],
		},
		{
			title: "Speed dial",
			description: "A plus button that opens three ways to create something.",
			code: '<FloatingActionMenu icon={<PlusIcon />} label="Create">\n  <FloatingActionMenuItem icon={<FileIcon />} onSelect={newDocument}>Document</FloatingActionMenuItem>\n  <FloatingActionMenuItem icon={<FolderIcon />} onSelect={newFolder}>Folder</FloatingActionMenuItem>\n  <FloatingActionMenuItem disabled>Template</FloatingActionMenuItem>\n</FloatingActionMenu>',
			composition: ["menu", "primary-action", "mobile"],
		},
	],
	ai: {
		whenToUse:
			"Use for the one action people come to a screen to do, such as compose or add, on touch-first or long scrolling layouts. Use FloatingActionMenu when that action has two to five kinds.",
		whenNotToUse:
			"Do not use for secondary actions, for several unrelated actions (use toolbar), or on dense desktop pages with a header that has room for a button.",
		commonMistakes: [
			"Putting two floating buttons on one screen",
			"Covering the last list row: add bottom padding to the content",
			'Using a vague label such as "Add" when the menu creates several things',
		],
		antiPatterns: [
			{
				mistake: "Offering more than five actions in the speed dial",
				insteadUse: "dropdown-menu",
				why: "A plain menu supports groups, separators and shortcuts, and scans faster.",
			},
			{
				mistake: "Using it for bulk actions on a selection",
				insteadUse: "action-bar",
				why: "Action bar shows the count, announces itself and can be cleared.",
			},
		],
		relatedComponents: ["button", "dropdown-menu", "action-bar", "back-to-top"],
		accessibilityNotes:
			"The label is always the accessible name, and icons are hidden from assistive technology. The speed dial is a menu button: Enter, Space or Down opens it, arrows move, Escape closes and returns focus. It is late in the DOM, so offer another route to a critical action.",
	},
	tags: ["fab", "speed-dial", "floating", "primary-action", "mobile"],
};
