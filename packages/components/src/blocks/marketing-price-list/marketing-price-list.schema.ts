import type { ComponentSchemaInput } from "@hex-core/registry";

export const marketingPriceListSchema: ComponentSchemaInput = {
	name: "marketing-price-list",
	displayName: "MarketingPriceList",
	description:
		"Menu or price list grouped by category: name, leader line and price on each line, with optional descriptions and badges. For food, services and treatments with one price each. Presentational and theme-driven.",
	category: "block",
	subcategory: "marketing",
	props: [
		{ name: "categories", type: "object", required: true, description: "ReadonlyArray<{ title; description?; items: { name; price; description?; badge? }[] }>. Prices are text, so 'from $40' works." },
		{ name: "title", type: "ReactNode", required: false, description: "Section heading." },
		{ name: "eyebrow", type: "ReactNode", required: false, description: "Section eyebrow above the title." },
		{ name: "description", type: "ReactNode", required: false, description: "Section subcopy below the heading." },
		{ name: "columns", type: "enum", required: false, default: "two", enumValues: ["one", "two"], description: "Categories side by side on ≥lg, or one narrow column." },
		{ name: "footnote", type: "ReactNode", required: false, description: "Small print below the list, e.g. taxes or allergens." },
		{ name: "actions", type: "ReactNode", required: false, description: "Link or button below the list." },
		{ name: "className", type: "string", required: false, description: "Additional classes applied to the root <section>." },
	],
	variants: [
		{
			name: "columns",
			description: "How many categories share a row on ≥lg.",
			default: "two",
			values: [
				{ value: "one", description: "One narrow column.", useWhen: "A single category, or long descriptions." },
				{ value: "two", description: "Two categories per row.", useWhen: "Two or more categories of similar length." },
			],
		},
	],
	slots: [{ name: "actions", description: "Link or button below the list.", required: false, acceptedTypes: ["ReactNode"] }],
	tokensUsed: ["background", "foreground", "muted-foreground", "border", "primary"],
	examples: [
		{
			title: "Bakery menu",
			description: "Two categories with descriptions and a badge.",
			code: `import { Badge, MarketingPriceList } from "@hex-core/components";

<MarketingPriceList
  title="Menu and prices"
  categories={[
    {
      title: "Breads",
      items: [
        { name: "Sourdough loaf", price: "$7", description: "24-hour ferment, 800 g" },
        { name: "Seeded rye", price: "$8", badge: <Badge variant="secondary">Vegan</Badge> },
      ],
    },
    {
      title: "Pastries",
      items: [
        { name: "Butter croissant", price: "$3.50" },
        { name: "Cinnamon roll", price: "$4", description: "Fridays and Saturdays" },
      ],
    },
  ]}
  footnote="Prices include tax. Ask us about allergens."
/>`,
			composition: ["marketing", "menu", "prices", "local-business"],
		},
	],
	ai: {
		whenToUse:
			"Use for a menu, a list of services or a rate card: restaurants, bakeries, salons, clinics, garages, gyms with single classes. Group by what the customer looks for first.",
		whenNotToUse:
			"Don't use to compare subscription plans (use marketing-pricing), to sell online with photos and a cart (use commerce-product-grid), or for tabular data with more than one value column (use table).",
		commonMistakes: [
			"Inventing prices — use the business's own list, or leave the section out.",
			"Putting 20 items in one category — split them so people can scan.",
			"Writing the price inside the name — price is its own field and lines up at the right.",
			"Mixing price formats ($7, 7.00, 7 dollars) in one list.",
		],
		relatedComponents: ["marketing-pricing", "marketing-gallery", "marketing-location", "commerce-product-grid"],
		accessibilityNotes:
			"Categories are headings, one level below the section title, each followed by a list. The leader line is aria-hidden, so a screen reader reads name then price.",
	},
	tags: ["block", "marketing", "menu", "prices", "price-list", "services", "local-business"],
};
