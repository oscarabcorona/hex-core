import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const noticeBarSchema: ComponentSchemaDefinition = {
	name: "notice-bar",
	displayName: "Notice Bar",
	description:
		"Quiet bar at the top or bottom that stays for as long as something is true, such as offline or unsaved changes. With a tone, one action and an optional close button. Announced once, and publishes its height for other sticky parts.",
	category: "component",
	subcategory: "feedback",
	props: [
		{
			name: "open",
			type: "boolean",
			required: false,
			default: true,
			description: "Whether the condition is true. The bar shows for as long as it is.",
		},
		{
			name: "tone",
			type: "enum",
			required: false,
			default: "info",
			description: "What the bar reports.",
			enumValues: ["info", "warning", "error"],
		},
		{
			name: "side",
			type: "enum",
			required: false,
			default: "top",
			description: "Edge it sits at. Put a top bar before the content and a bottom bar after it.",
			enumValues: ["top", "bottom"],
		},
		{
			name: "sticky",
			type: "boolean",
			required: false,
			default: true,
			description:
				"Stay in view while the content scrolls, and publish the height as --notice-bar-top or --notice-bar-bottom on its scroll container (<html> for the page).",
		},
		{
			name: "action",
			type: "ReactNode",
			required: false,
			description: "The one thing the user can do about it: a small Button or a Link.",
		},
		{
			name: "icon",
			type: "ReactNode",
			required: false,
			description: "Replaces the icon of the tone. Pass null for no icon.",
		},
		{
			name: "closable",
			type: "boolean",
			required: false,
			default: false,
			description:
				"Show a close button. A closed bar comes back when the condition starts again, or its tone changes.",
		},
		{
			name: "onClose",
			type: "function",
			required: false,
			description: "Called when the user closes the bar. Signature: () => void.",
		},
		{
			name: "closeLabel",
			type: "string",
			required: false,
			default: "Close",
			description: "Accessible name of the close button.",
		},
		{
			name: "announcement",
			type: "string",
			required: false,
			description: "Text to announce instead of the visible one. A new text is announced again.",
		},
		{
			name: "labels",
			type: "object",
			required: false,
			description:
				"Words that say the tone to screen readers, for translation: { info, warning, error }. Default: Info, Warning, Error.",
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			default: "Notice",
			description: "Accessible name of the bar.",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional CSS classes for the root element, merged last.",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the root element, which is always in the page. Needs React 19.",
		},
	],
	variants: [
		{
			name: "tone",
			description: "What the bar reports.",
			values: [
				{ value: "info", description: "Neutral information.", useWhen: "nothing is wrong, such as a trial that ends soon" },
				{ value: "warning", description: "Something needs care.", useWhen: "the user can go on but may lose something, such as unsaved changes" },
				{ value: "error", description: "Something does not work.", useWhen: "the user can't go on until it is solved, such as a failed payment" },
			],
			default: "info",
		},
		{
			name: "side",
			description: "Edge the bar sits at.",
			values: [
				{ value: "top", description: "Sticks to the top of its scroll container.", useWhen: "the notice concerns the whole page" },
				{ value: "bottom", description: "Sticks to the bottom of its scroll container.", useWhen: "the top is taken, or the notice belongs to a form or editor above it" },
			],
			default: "top",
		},
	],
	slots: [
		{
			name: "children",
			description: "One short sentence: what is true, and what it means for the user.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "action",
			description: "One small button or link.",
			required: false,
			acceptedTypes: ["Button", "Link"],
		},
	],
	dependencies: {
		npm: ["class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "foreground", "destructive", "chart-3", "chart-4", "primary", "ring"],
	examples: [
		{
			title: "Offline",
			description: "Stays until the connection is back.",
			code: '<NoticeBar tone="warning" action={<Button size="sm" variant="outline">Try again</Button>}>\n  You are offline. Changes are kept on this device.\n</NoticeBar>',
			composition: ["offline", "status", "banner"],
		},
		{
			title: "Closable",
			description: "Information the user may put away.",
			code: "<NoticeBar closable>Your trial ends in 3 days.</NoticeBar>",
			composition: ["trial", "status", "banner"],
		},
		{
			title: "Below it, a sticky header",
			description: "The header moves down by the height of the bar, and back up when it goes.",
			code: '<NoticeBar open={!online} tone="warning">You are offline.</NoticeBar>\n<header className="sticky top-[var(--notice-bar-top,0px)]">Header</header>',
			composition: ["sticky", "header", "layout"],
		},
	],
	ai: {
		whenToUse:
			"Use for a condition that lasts and concerns the whole page or editor: offline, changes not saved, read-only mode, a trial that ends. Pair it with usePersistentState to warn while a change is only in memory.",
		whenNotToUse:
			"Don't use for the result of an action (use sonner), for a message about one part of the content (use alert), or for a question the user must answer first (use alert-dialog).",
		commonMistakes: [
			"Rendering NoticeBar only when needed: keep it mounted and pass open, or the announcement and the way out are lost",
			"Closing it on a timer. It goes when the condition ends, not before",
			"Making a warning closable while the user can still lose work",
			"Placing a bottom bar before the content: sticky only holds inside its parent, so put it last",
			"Sticky headers with top-0 below it: use top-[var(--notice-bar-top,0px)]",
			"A bottom bar on a page with a fixed BottomNav, which covers it: add bottom-[var(--bottom-nav-height,0px)]",
			"Two sticky bars on one side: they cover each other. Show the most serious one",
		],
		antiPatterns: [
			{
				mistake: "Using NoticeBar to say that something was saved",
				insteadUse: "sonner",
				why: "That is an event, not a lasting condition. A toast goes by itself.",
			},
			{
				mistake: "Using NoticeBar for an error of one form",
				insteadUse: "alert",
				why: "An alert sits next to what it is about.",
			},
		],
		relatedComponents: ["alert", "sonner", "alert-dialog", "action-bar", "use-persistent-state"],
		accessibilityNotes:
			"A status region that is always in the page announces the tone and the text politely, once when the bar appears and again when the tone or announcement changes, not on every render. The bar is a named region, so it can be found again later. Put a changing number, such as a countdown, in the text: it is not read at each step. Focus is never taken; when the bar goes while focused, focus returns to where the user came from. The tone is told by an icon and a word, not only by color. Under reduced motion it appears and goes at once.",
	},
	tags: ["banner", "notice", "status", "offline", "unsaved", "sticky", "system-message"],
};
