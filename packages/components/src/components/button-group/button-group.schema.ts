import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for Button Group. */
export const buttonGroupSchema: ComponentSchemaDefinition = {
	name: "button-group",
	displayName: "Button Group",
	category: "component",
	subcategory: "actions",
	description: "Joins related buttons into one control, in a row or a column, with optional separators. Also the base for a split button with a menu.",
	props: [
		{
			name: "aria-label",
			type: "string",
			required: false,
			description: "Accessible name that says what the buttons have in common. Needed unless aria-labelledby is set",
		},
		{
			name: "orientation",
			type: "enum",
			required: false,
			default: "horizontal",
			enumValues: ["horizontal", "vertical"],
			description: "Row or column",
		},
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "Buttons, separators and menu triggers",
		},
		{
			name: "tone",
			type: "enum",
			required: false,
			default: "solid",
			enumValues: ["solid", "subtle"],
			description: "ButtonGroupSeparator: line strength",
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
			name: "orientation",
			description: "Row or column",
			default: "horizontal",
			values: [
				{
					value: "horizontal",
					description: "Side by side",
					useWhen: "almost always; the labels are short",
				},
				{
					value: "vertical",
					description: "Stacked",
					useWhen: "the group floats at the edge of a map or canvas",
				},
			],
		},
		{
			name: "tone",
			description: "Line strength of the separator",
			default: "solid",
			values: [
				{
					value: "solid",
					description: "Light line for dark fills",
					useWhen: "the buttons are filled, such as primary or destructive",
				},
				{
					value: "subtle",
					description: "Faint dark line",
					useWhen: "the buttons are light, such as secondary or ghost",
				},
			],
		},
	],
	slots: [
		{
			name: "children",
			description: "Buttons, as direct children",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "ButtonGroupSeparator",
			description: "Line between two buttons that have no border",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground"],
	examples: [
		{
			title: "Joined actions",
			description: "Outlined buttons share their borders",
			code: '<ButtonGroup aria-label="Change period">\n  <Button variant="outline">Day</Button>\n  <Button variant="outline">Week</Button>\n  <Button variant="outline">Month</Button>\n</ButtonGroup>',
			composition: ["toolbar"],
		},
		{
			title: "Vertical",
			description: "Zoom controls on a map",
			code: '<ButtonGroup orientation="vertical" aria-label="Zoom">\n  <Button variant="outline">Zoom in</Button>\n  <Button variant="outline">Zoom out</Button>\n</ButtonGroup>',
			composition: ["toolbar", "map"],
		},
		{
			title: "Split button",
			description: "A main action with alternatives in a menu",
			code: '<ButtonGroup aria-label="Merge pull request">\n  <Button>Merge</Button>\n  <ButtonGroupSeparator />\n  <DropdownMenu>\n    <DropdownMenuTrigger asChild>\n      <Button size="icon" aria-label="More merge options">\n        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">\n          <path d="m6 9 6 6 6-6" />\n        </svg>\n      </Button>\n    </DropdownMenuTrigger>\n    <DropdownMenuContent align="end">\n      <DropdownMenuItem>Squash and merge</DropdownMenuItem>\n      <DropdownMenuItem>Rebase and merge</DropdownMenuItem>\n    </DropdownMenuContent>\n  </DropdownMenu>\n</ButtonGroup>',
			composition: ["dropdown-menu", "form-action"],
		},
	],
	ai: {
		whenToUse: "Use for two to five actions that belong together, and for a split button: one main action with its alternatives in a menu.",
		whenNotToUse: "Don't use to pick one option that stays selected; use ToggleGroup. Don't use for many mixed controls; use Toolbar, which has arrow key movement. Don't join actions that are unrelated.",
		commonMistakes: [
			"Leaving out aria-label, so the group has no name",
			"Leaving the menu button of a split button without its own accessible name",
			"Mixing variants in one group; only the first and last corners are rounded, so they must look alike",
			"Wrapping a button in a div; it must be a direct child to be joined",
			"Putting more buttons in a row than a phone can fit; the row does not wrap, so stack them there",
		],
		antiPatterns: [
			{
				mistake: "Marking the chosen view by changing one button's variant",
				insteadUse: "toggle-group",
				why: "Color alone does not say which one is on. ToggleGroup announces the state.",
			},
			{
				mistake: "Joining ten formatting controls",
				insteadUse: "toolbar",
				why: "Every button here is a Tab stop. Toolbar is one stop with arrow keys.",
			},
		],
		relatedComponents: ["button", "toggle-group", "toolbar", "dropdown-menu", "separator"],
		accessibilityNotes: "Has the group role and needs a name. Each button stays its own Tab stop, and the focus ring is drawn above the neighboring button. Separators are decorative and hidden from assistive technology.",
	},
	tags: ["button-group", "split-button", "actions", "segmented", "toolbar"],
};
