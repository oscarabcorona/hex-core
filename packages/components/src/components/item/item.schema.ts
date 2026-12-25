import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const itemSchema: ComponentSchemaDefinition = {
	name: "item",
	displayName: "Item",
	description:
		"A list row with media, title, description and actions, and a group that makes a real list of them. The whole row can be a link while its actions stay usable.",
	category: "component",
	subcategory: "data-display",
	props: [
		{ name: "variant", type: "enum", required: false, default: "default", description: "Item: surface of the row (default, outline, muted). ItemMedia: default, or icon for a framed icon.", enumValues: ["default", "outline", "muted", "icon"] },
		{ name: "size", type: "enum", required: false, default: "md", description: "Item only. Padding and gap.", enumValues: ["sm", "md"] },
		{ name: "divided", type: "boolean", required: false, default: false, description: "ItemGroup only. Lines between rows instead of gaps." },
		{ name: "href", type: "string", required: false, description: "ItemLink only. Destination of the row. Unsafe schemes are dropped." },
		{ name: "external", type: "boolean", required: false, default: false, description: "ItemLink only. Open in a new tab and say so." },
		{ name: "asChild", type: "boolean", required: false, default: false, description: "ItemLink only. Style the single child, such as your router's link." },
		{ name: "className", type: "string", required: false, description: "Every part. Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Every part. Ref to its element. Needs React 19." },
	],
	variants: [
		{
			name: "variant",
			description: "Surface of the row, or of its media box.",
			values: [
				{ value: "default", description: "No surface.", useWhen: "rows inside a card or a divided list" },
				{ value: "outline", description: "Border and light shadow.", useWhen: "separate rows directly on the page" },
				{ value: "muted", description: "Muted background.", useWhen: "a secondary row, such as an attachment" },
				{ value: "icon", description: "Framed 40px box, for the media part only.", useWhen: "the row leads with an icon rather than a picture" },
			],
			default: "default",
		},
		{
			name: "size",
			description: "Padding and gap of the row.",
			values: [
				{ value: "sm", description: "Tight padding.", useWhen: "long lists and side panels" },
				{ value: "md", description: "Roomy padding.", useWhen: "settings and short lists" },
			],
			default: "md",
		},
	],
	slots: [
		{ name: "ItemMedia", description: "Leading avatar, thumbnail or icon.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "ItemContent", description: "Column holding ItemTitle and ItemDescription.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "ItemTitle", description: "Main text; holds ItemLink when the row is a link.", required: true, acceptedTypes: ["ReactNode"] },
		{ name: "ItemDescription", description: "Secondary text.", required: false, acceptedTypes: ["ReactNode"] },
		{ name: "ItemActions", description: "Trailing buttons or metadata.", required: false, acceptedTypes: ["ReactNode"] },
	],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils", "primitives/link/link"], peer: ["react", "react-dom"] },
	tokensUsed: ["foreground", "muted-foreground", "border", "background", "muted", "accent", "ring"],
	examples: [
		{
			title: "Linked rows with actions",
			description: "Each row opens a project; its button still works on its own",
			code: '<ItemGroup divided>\n  <Item>\n    <ItemContent>\n      <ItemTitle><ItemLink href="/projects/atlas">Atlas</ItemLink></ItemTitle>\n      <ItemDescription>Updated two hours ago</ItemDescription>\n    </ItemContent>\n    <ItemActions>\n      <Button variant="outline" size="sm" aria-label="Share Atlas">Share</Button>\n    </ItemActions>\n  </Item>\n  <Item>\n    <ItemContent>\n      <ItemTitle><ItemLink href="/projects/borealis">Borealis</ItemLink></ItemTitle>\n      <ItemDescription>Updated yesterday</ItemDescription>\n    </ItemContent>\n    <ItemActions>\n      <Button variant="outline" size="sm" aria-label="Share Borealis">Share</Button>\n    </ItemActions>\n  </Item>\n</ItemGroup>',
			composition: ["list", "navigation", "projects"],
		},
		{
			title: "Setting with an icon",
			description: "A single outlined row with media and one action",
			code: '<Item variant="outline">\n  <ItemMedia variant="icon">\n    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">\n      <path d="M4 6h16v12H4zM4 7l8 6 8-6" />\n    </svg>\n  </ItemMedia>\n  <ItemContent>\n    <ItemTitle>Email address</ItemTitle>\n    <ItemDescription>ana@example.com</ItemDescription>\n  </ItemContent>\n  <ItemActions>\n    <Button variant="outline" size="sm">Change</Button>\n  </ItemActions>\n</Item>',
			composition: ["settings", "account"],
		},
	],
	ai: {
		whenToUse:
			"Use for rows that lead with a name and some detail: files, members, projects, settings, notifications. Wrap related rows in the group so they are announced as a list.",
		whenNotToUse:
			"Don't use for data compared across columns (use table). Don't use for choices in a menu (use dropdown-menu) or a searchable list (use command). Don't use for label and value pairs (use data-list).",
		commonMistakes: [
			"Wrapping the whole row in a link: buttons inside a link are invalid and hard to use, so put the link in the title",
			"Several rows whose buttons have the same name: say which row each one belongs to",
			"Positioning the title or content part, which shrinks the link's hit area to that part",
			"Passing the rows inside a fragment, which makes one list item of them all",
		],
		antiPatterns: [
			{ mistake: "Lining up several values per row to look like columns", insteadUse: "table", why: "A table ties each value to its column header; a list row can't." },
			{ mistake: "Listing the fields of one record as rows", insteadUse: "data-list", why: "Data List uses a description list, so each value is read with its label." },
		],
		relatedComponents: ["link", "avatar", "button", "table", "data-list", "card"],
		accessibilityNotes:
			"The group is a ul with one li per row, so screen readers give the number of rows. The row's link is named by its title only and covers the row for pointer users; trailing actions sit above it and are separate tab stops. The focus ring is drawn around the whole row. The title is plain text: put a heading element inside it when rows act as sections.",
	},
	tags: ["item", "list", "row", "media", "list-item", "settings"],
};
