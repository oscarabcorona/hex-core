import type { ComponentSchemaInput } from "@hex-core/registry";

export const marketingGallerySchema: ComponentSchemaInput = {
	name: "marketing-gallery",
	displayName: "MarketingGallery",
	description:
		"Photo gallery section: a responsive grid of photos with optional captions and links. 'grid' keeps photos equal; 'mosaic' makes the first one large. Two per row on phones. Presentational and theme-driven.",
	category: "block",
	subcategory: "marketing",
	props: [
		{ name: "photos", type: "object", required: true, description: "ReadonlyArray<{ image: ReactNode; caption?: ReactNode; href?: string }>. Pass <img> or your framework's image component with real alt text." },
		{ name: "title", type: "ReactNode", required: false, description: "Section heading." },
		{ name: "eyebrow", type: "ReactNode", required: false, description: "Section eyebrow above the title." },
		{ name: "description", type: "ReactNode", required: false, description: "Section subcopy below the heading." },
		{ name: "layout", type: "enum", required: false, default: "grid", enumValues: ["grid", "mosaic"], description: "'grid' for equal photos, 'mosaic' to make the first photo four times as big." },
		{ name: "columns", type: "enum", required: false, default: "three", enumValues: ["three", "four"], description: "Photos per row on ≥lg. Phones always show two." },
		{ name: "actions", type: "ReactNode", required: false, description: "Link or button below the photos." },
		{ name: "className", type: "string", required: false, description: "Additional classes applied to the root <section>." },
	],
	variants: [
		{
			name: "layout",
			description: "How the photos share the space.",
			default: "grid",
			values: [
				{ value: "grid", description: "Equal photos.", useWhen: "Every photo matters the same: products, finished jobs, rooms." },
				{ value: "mosaic", description: "First photo spans two rows and two columns.", useWhen: "One photo is clearly the best, and the count leaves no gap (6 with three columns, 5 with four)." },
			],
		},
	],
	slots: [{ name: "actions", description: "Link or button below the photos.", required: false, acceptedTypes: ["ReactNode"] }],
	tokensUsed: ["background", "foreground", "muted", "muted-foreground", "primary", "ring"],
	examples: [
		{
			title: "Photos of a bakery",
			description: "Mosaic with captions and a link to more photos.",
			code: `import { Button, MarketingGallery } from "@hex-core/components";

<MarketingGallery
  layout="mosaic"
  columns="four"
  title="From the oven"
  description="What comes out of our kitchen on a normal morning."
  photos={[
    { image: <img src="/loaves.jpg" alt="Sourdough loaves on a wooden rack" />, caption: "Sourdough, every morning" },
    { image: <img src="/croissants.jpg" alt="Tray of butter croissants" />, caption: "Butter croissants" },
    { image: <img src="/counter.jpg" alt="The shop counter with fresh bread" />, caption: "The counter" },
    { image: <img src="/cake.jpg" alt="Carrot cake with walnuts" />, caption: "Cakes to order" },
    { image: <img src="/coffee.jpg" alt="Coffee with a cinnamon roll" />, caption: "Coffee and rolls" },
  ]}
  actions={<Button variant="outline">See all photos</Button>}
/>`,
			composition: ["marketing", "gallery", "photos", "local-business"],
		},
	],
	ai: {
		whenToUse:
			"Use when pictures do the selling: restaurants, bakeries, salons, hotels, gyms, builders, portfolios. Use 5 to 9 real photos of the place, the people or the work.",
		whenNotToUse:
			"Don't use for a product catalog with prices (use commerce-product-grid), customer logos (use marketing-logo-cloud) or icon features (use marketing-feature-grid).",
		commonMistakes: [
			"Filling the gallery with stock or placeholder pictures — leave the section out until there are real photos.",
			"Repeating the caption as alt text — the alt says what the photo shows, the caption adds something new.",
			"Using layout='mosaic' with a photo count that leaves an empty cell — use 6 with three columns, or 5 or 9 with four.",
			"Passing full-size camera files — export near 1200px wide and lazy-load everything below the first screen.",
		],
		relatedComponents: ["marketing-hero", "marketing-price-list", "marketing-location", "image-compare"],
		accessibilityNotes:
			"Photos are list items holding a <figure> with a <figcaption>. Every image needs alt text; when href is set, that alt text is also the link's name.",
	},
	tags: ["block", "marketing", "gallery", "photos", "pictures", "portfolio", "local-business"],
};
