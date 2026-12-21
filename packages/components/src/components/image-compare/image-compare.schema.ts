import type { ComponentSchemaInput } from "@hex-core/registry";

export const imageCompareSchema: ComponentSchemaInput = {
	name: "image-compare",
	displayName: "ImageCompare",
	description:
		"Compare two versions of one picture, such as a design against the built page or a photo before and after. A movable divider, or both pictures side by side.",
	category: "component",
	subcategory: "display",
	props: [
		{ name: "before", type: "ReactNode", required: true, description: "First picture (left). An <img> or your framework's image component, with alt text." },
		{ name: "after", type: "ReactNode", required: true, description: "Second picture (right)." },
		{ name: "beforeLabel", type: "string", required: false, default: "Before", description: "Label on the first picture." },
		{ name: "afterLabel", type: "string", required: false, default: "After", description: "Label on the second picture." },
		{ name: "mode", type: "enum", required: false, default: "slider", enumValues: ["slider", "side-by-side"], description: "Divider over stacked pictures, or both pictures next to each other (stacked on phones)." },
		{ name: "defaultPosition", type: "number", required: false, default: 50, description: "Where the divider starts, 0–100.", constraints: { min: 0, max: 100 } },
		{ name: "ratio", type: "number", required: false, default: 1.6, description: "Width divided by height of each frame. Pictures are cropped from the top to fit." },
		{ name: "aria-label", type: "string", required: false, description: "Accessible name. Defaults to 'Compare <beforeLabel> and <afterLabel>'." },
	],
	variants: [
		{
			name: "mode",
			description: "How the two pictures are shown.",
			default: "slider",
			values: [
				{ value: "slider", description: "One picture over the other with a movable divider.", useWhen: "Both pictures share one frame and size, and small differences matter." },
				{ value: "side-by-side", description: "Two labelled frames.", useWhen: "The pictures differ in layout, or the reader should see both whole." },
			],
		},
	],
	tokensUsed: ["background", "foreground", "muted", "border", "ring"],
	examples: [
		{
			title: "Design against the built page",
			description: "Drag the divider to check a page against its design.",
			code: `import { ImageCompare } from "@hex-core/components";

<ImageCompare
  beforeLabel="Design"
  afterLabel="Built"
  before={<img src="/design.png" alt="Approved design of the home page" />}
  after={<img src="/built.png" alt="Screenshot of the built home page" />}
/>`,
			composition: ["review", "qa", "comparison"],
		},
	],
	ai: {
		whenToUse:
			"Use to let a person judge two versions of the same picture: design against build, before and after a renovation, original against edited photo.",
		whenNotToUse:
			"Don't use for more than two pictures (use tabs or a grid). Don't use to compare facts (use compare-table) or code (use code-block with a diff).",
		commonMistakes: [
			"Comparing pictures of different sizes in slider mode — the crops do not line up; capture both at one viewport width.",
			"Using the same alt text for both pictures — say which version each one is.",
			"Using the slider as the only proof of a match — write the measured difference beside it.",
		],
		relatedComponents: ["compare-table", "aspect-ratio", "preview-card", "slider"],
		accessibilityNotes:
			"The divider is a native range input: arrow keys, Home and End move it, and its value text names both pictures. Both images stay in the accessibility tree at every position. Side-by-side mode has no control.",
	},
	tags: ["image", "compare", "before-after", "diff", "review", "design"],
};
