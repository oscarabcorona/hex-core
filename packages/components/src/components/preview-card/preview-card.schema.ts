import type { ComponentSchemaInput } from "@hex-core/registry";

export const previewCardSchema: ComponentSchemaInput = {
	name: "preview-card",
	displayName: "PreviewCard",
	description:
		"Picture-first card for choosing between designs, templates or files: preview on top, then name, tags, the reason it was suggested, and an optional choose button.",
	category: "component",
	subcategory: "display",
	props: [
		{ name: "image", type: "ReactNode", required: true, description: "The picture. An <img> or your framework's image component." },
		{ name: "title", type: "ReactNode", required: true, description: "Name of the item." },
		{ name: "tags", type: "object", required: false, description: "readonly string[]. Short words shown as badges; keep them unique." },
		{ name: "tagsLabel", type: "string", required: false, default: "Tags", description: "Name of the tag list for screen readers." },
		{ name: "reason", type: "ReactNode", required: false, description: "Why this item was suggested, in one sentence." },
		{ name: "reasonLabel", type: "string", required: false, default: "Why it fits", description: "Heading of the reason." },
		{ name: "meta", type: "ReactNode", required: false, description: "Small text beside the title, e.g. a match score or a date." },
		{ name: "selected", type: "boolean", required: false, default: false, description: "Whether the item is the chosen one (controlled)." },
		{ name: "onSelectedChange", type: "function", required: false, description: "(selected: boolean) => void. When provided, the card shows a choose button." },
		{ name: "selectLabel", type: "string", required: false, default: "Choose", description: "Text of the choose button." },
		{ name: "selectedLabel", type: "string", required: false, default: "Chosen", description: "Text of the choose button once selected." },
		{ name: "actions", type: "ReactNode", required: false, description: "Extra controls beside the choose button, e.g. a preview link." },
		{ name: "ratio", type: "number", required: false, default: 1.33, description: "Width divided by height of the picture. Cropped from the top." },
	],
	slots: [
		{ name: "image", description: "Preview picture.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "actions", description: "Controls beside the choose button.", required: false, acceptedTypes: ["ReactNode"] },
	],
	tokensUsed: ["card", "card-foreground", "foreground", "muted", "muted-foreground", "border", "primary"],
	examples: [
		{
			title: "Choose a design",
			description: "One choice of several, with the reason it was suggested.",
			code: `import { PreviewCard } from "@hex-core/components";

<PreviewCard
  image={<img src="/warm-editorial.png" alt="" />}
  title="Warm editorial"
  tags={["Food", "Photo-led", "Serif"]}
  meta="92% match"
  reason="Large photos and a short menu, like the request."
  selected
  onSelectedChange={() => undefined}
/>`,
			composition: ["gallery", "design", "selection"],
		},
	],
	ai: {
		whenToUse:
			"Use in a grid when people pick by looking: design references, templates, themes, generated images. Say in one sentence why each one was suggested.",
		whenNotToUse:
			"Don't use for text-first items (use app-grid-list), products with a price (use commerce-product-grid) or a plain container (use card).",
		commonMistakes: [
			"Writing a reason that fits every card ('modern and clean') — name what in the request it answers.",
			"Showing more than five tags — they wrap into a wall; keep the ones that separate this card from the next.",
			"Keeping selected state in each card when only one may be chosen — hold the chosen id in the parent.",
		],
		relatedComponents: ["card", "badge", "app-grid-list", "image-compare"],
		accessibilityNotes:
			"The card is an <article> named by its title. The choose button is a toggle with aria-pressed, and its name includes the title, so 'Choose Warm editorial' is read. Give the image an empty alt when the title already describes it. The chosen state is a border and a text change, not color alone.",
	},
	tags: ["card", "preview", "design", "template", "gallery", "selection", "tags"],
};
