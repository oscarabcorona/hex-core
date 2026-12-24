import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const loadingOverlaySchema: ComponentSchemaDefinition = {
	name: "loading-overlay",
	displayName: "Loading Overlay",
	description:
		"Covers its content while it loads, keeping it mounted but unusable, with an optional delay so short loads never flash.",
	category: "component",
	subcategory: "feedback",
	props: [
		{
			name: "loading",
			type: "boolean",
			required: true,
			description: "Whether the covered content is loading.",
		},
		{
			name: "delay",
			type: "number",
			required: false,
			default: 0,
			description: "Milliseconds to wait before covering the content.",
		},
		{
			name: "label",
			type: "string",
			required: false,
			default: "Loading…",
			description: "Status announced to screen readers when the cover appears.",
		},
		{
			name: "indicator",
			type: "ReactNode",
			required: false,
			description:
				"Visual shown on the cover, a skeleton card by default. Decorative, since label carries the meaning.",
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
			description: "Ref to the outer element. Needs React 19.",
		},
	],
	variants: [],
	slots: [
		{
			name: "children",
			description: "Content to cover. It stays mounted and keeps its state.",
			required: true,
			acceptedTypes: ["ReactNode"],
		},
		{
			name: "indicator",
			description: "Replacement for the default skeleton card.",
			required: false,
			acceptedTypes: ["ReactNode"],
		},
	],
	dependencies: {
		npm: ["clsx", "tailwind-merge"],
		internal: ["primitives/loading/loading", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: ["background", "card", "border", "muted", "foreground"],
	examples: [
		{
			title: "Refreshing a card",
			description: "The old numbers stay in place under the cover.",
			code: '<LoadingOverlay loading label="Refreshing totals" className="w-64 rounded-md border border-border">\n  <div className="p-4 text-sm">\n    <p>Orders today</p>\n    <p className="text-2xl font-semibold">128</p>\n  </div>\n</LoadingOverlay>',
			composition: ["card", "loading", "refresh"],
		},
		{
			title: "Saving a form",
			description: "A 300 ms delay keeps fast saves from flashing.",
			code: '<LoadingOverlay loading={isSaving} delay={300} label="Saving profile">\n  <ProfileForm onSubmit={save} />\n</LoadingOverlay>',
			composition: ["form", "loading", "async"],
		},
	],
	ai: {
		whenToUse:
			"Use when content already on screen is being refreshed or saved and must not be used meanwhile: a table reloading, a form submitting, a card recalculating.",
		whenNotToUse:
			"Do not use for a first load with nothing to cover (use skeleton or loading), for a single button (use its loading prop), or when progress is measurable (use progress).",
		commonMistakes: [
			"Unmounting the children while loading, which loses their state and collapses the layout",
			"Leaving delay at 0 for requests that usually finish in a moment",
			"Relying on the cover to block a double submit during the delay: disable the submit button as well",
		],
		antiPatterns: [
			{
				mistake: "Covering an empty area on first load",
				insteadUse: "skeleton",
				why: "Skeletons show the shape of what is coming. A cover over nothing says less.",
			},
			{
				mistake: "Covering a whole form because one button is busy",
				insteadUse: "button",
				why: "Button has a loading prop that disables only that action.",
			},
			{
				mistake: "Showing a cover for a long upload",
				insteadUse: "progress",
				why: "Progress tells users how much is left.",
			},
		],
		relatedComponents: ["loading", "skeleton", "progress", "button"],
		accessibilityNotes:
			"The content gets aria-busy as soon as loading starts, and inert while covered. The label is announced politely from a status region outside the busy content. Focus that was inside returns when the cover lifts, unless the user has moved on.",
	},
	tags: ["loading", "overlay", "busy", "spinner", "async", "inert"],
};
