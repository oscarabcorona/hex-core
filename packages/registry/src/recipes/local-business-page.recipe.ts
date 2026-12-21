import type { RecipeDefinition } from "../recipe-schema.js";

export const localBusinessPageRecipe: RecipeDefinition = {
	slug: "local-business-page",
	kind: "page",
	pageType: "landing",
	title: "Local business page",
	summary:
		"A one-page website for a place people visit, composed from header, photo hero, gallery, price list, reviews, location with opening hours, contact form, and a footer.",
	tags: ["local-business", "marketing", "page"],
	brief:
		"Assemble the public page of a real place: a header with the phone number or booking button, a full-width photo hero, a gallery of real photos, the menu or services with prices, a few reviews, the address with opening hours, a contact or booking form, and a footer. A visitor on a phone should find the prices, the hours and the way there within one scroll.",
	theme: { preset: "default", tokenBudget: 4200 },
	sections: [
		{ id: "header", block: "marketing-header", intent: "Name of the business, section links, and a call or book button.", role: "primary" },
		{ id: "hero", block: "marketing-hero", intent: "One real photo of the place or the work, with layout='photo'.", role: "primary" },
		{ id: "gallery", block: "marketing-gallery", intent: "Real photos of the place, the people and the work.", role: "supporting" },
		{ id: "prices", block: "marketing-price-list", intent: "Menu, services or classes with prices.", role: "primary" },
		{ id: "reviews", block: "marketing-testimonial", intent: "Reviews from real customers.", role: "optional" },
		{ id: "location", block: "marketing-location", intent: "Address, opening hours and directions.", role: "primary" },
		{ id: "contact", block: "marketing-contact", intent: "Booking or contact form for questions.", role: "supporting" },
		{ id: "footer", block: "marketing-footer", intent: "Phone, social links, and legal line.", role: "primary" },
	],
	layout:
		"Stack the sections vertically in declared order inside a single page wrapper (no max-width on the page itself — each block manages its own container and padding). Header first, footer last. Drop the gallery or the reviews when there are no real photos or quotes rather than filling them with placeholders, and drop the contact form when people only call or walk in. Each section installs as its own file — import a block from `@/components/ui/<section.block>` (e.g. import { MarketingLocation } from \"@/components/ui/marketing-location\").",
	tokenBudget: 4200,
};
