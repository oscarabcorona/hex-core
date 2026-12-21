import type { ComponentSchemaInput } from "@hex-core/registry";

export const marketingLocationSchema: ComponentSchemaInput = {
	name: "marketing-location",
	displayName: "MarketingLocation",
	description:
		"Where a place is and when it opens: address, contact links and opening hours beside a map or a photo of the entrance. Presentational and theme-driven; it reads no clock.",
	category: "block",
	subcategory: "marketing",
	props: [
		{ name: "title", type: "ReactNode", required: true, description: "Section heading, e.g. 'Visit us'." },
		{ name: "hours", type: "object", required: true, description: "ReadonlyArray<{ days: ReactNode; hours: ReactNode; current?: boolean }>. One row per day or range; current emphasizes a row." },
		{ name: "hoursLabel", type: "ReactNode", required: false, default: "Opening hours", description: "Heading above the hours. Pass a translation when the page is not in English." },
		{ name: "address", type: "ReactNode", required: false, description: "Street address." },
		{ name: "contact", type: "ReactNode", required: false, description: "Phone and email links." },
		{ name: "map", type: "ReactNode", required: false, description: "Map embed (iframe with a title) or a photo of the entrance." },
		{ name: "eyebrow", type: "ReactNode", required: false, description: "Section eyebrow above the title." },
		{ name: "description", type: "ReactNode", required: false, description: "Subcopy below the heading, e.g. parking or transit." },
		{ name: "note", type: "ReactNode", required: false, description: "Exceptions below the hours, e.g. holidays." },
		{ name: "actions", type: "ReactNode", required: false, description: "Buttons such as 'Get directions' and 'Call'." },
		{ name: "className", type: "string", required: false, description: "Additional classes applied to the root <section>." },
	],
	slots: [
		{ name: "map", description: "Map or photo beside the details on ≥lg.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "actions", description: "Directions and call buttons.", required: false, acceptedTypes: ["ReactNode"] },
	],
	tokensUsed: ["background", "foreground", "muted", "muted-foreground", "border", "primary"],
	examples: [
		{
			title: "Visit us",
			description: "Address, phone, hours and a map.",
			code: `import { Button, MarketingLocation } from "@hex-core/components";

<MarketingLocation
  title="Visit us"
  address={<>12 Mill Street<br />Springfield</>}
  contact={<a href="tel:+15550100">555 0100</a>}
  hours={[
    { days: "Monday to Friday", hours: "7:00 – 18:00" },
    { days: "Saturday", hours: "8:00 – 14:00" },
    { days: "Sunday", hours: "Closed" },
  ]}
  note="Closed on public holidays."
  map={<img src="/storefront.jpg" alt="The entrance on Mill Street, with a green door" />}
  actions={<Button asChild><a href="https://maps.example.com">Get directions</a></Button>}
/>`,
			composition: ["marketing", "location", "hours", "local-business"],
		},
	],
	ai: {
		whenToUse:
			"Use on the website of any place people visit: shops, restaurants, clinics, gyms, offices. Put it near the end of the page, and link to it from the header.",
		whenNotToUse:
			"Don't use for a business with no public address. Don't use for a contact form alone (use marketing-contact) or an event calendar (use calendar).",
		commonMistakes: [
			"Inventing an address, phone or hours — ask the business; wrong hours send people to a closed door.",
			"Computing today's row on the server — the server's time zone is not the shop's; set current from the shop's own time zone.",
			"Leaving the title off a map iframe — a screen reader then announces an unnamed frame.",
			"Showing the phone number as plain text — on a phone it should be a tel: link.",
		],
		relatedComponents: ["marketing-contact", "marketing-price-list", "marketing-gallery", "marketing-footer"],
		accessibilityNotes:
			"Contact details sit in an <address>; hours are a description list, so each day is read with its times. The emphasized row is bold only: also write 'Today' in its text if the emphasis matters.",
	},
	tags: ["block", "marketing", "location", "hours", "address", "visit", "local-business"],
};
