import type { ComponentSchemaDefinition } from "@hex-core/registry";

export const avatarGroupSchema: ComponentSchemaDefinition = {
	name: "avatar-group",
	displayName: "Avatar Group",
	description:
		"Overlapping avatars for a set of people, with a limit that turns the rest into \"+N\" and a name that gives the total to screen readers.",
	category: "component",
	subcategory: "data-display",
	props: [
		{ name: "label", type: "string", required: true, description: "Who these people are, such as Reviewers. The total is added to it: Reviewers (7)." },
		{ name: "max", type: "number", required: false, description: "Most avatars to show; the rest become +N. Shows all by default." },
		{ name: "total", type: "number", required: false, description: "Number of people when it is more than the avatars passed in." },
		{ name: "overflowLabel", type: "string", required: false, description: "Text read for the +N avatar. Defaults to N more; set it for other languages." },
		{ name: "size", type: "enum", required: false, default: "md", description: "Size of every avatar and how much they overlap.", enumValues: ["sm", "md", "lg"] },
		{ name: "children", type: "ReactNode", required: true, description: "The avatars, passed directly rather than inside a fragment." },
		{ name: "className", type: "string", required: false, description: "Additional CSS classes." },
		{ name: "ref", type: "object", required: false, description: "Ref to the group. Needs React 19." },
	],
	variants: [
		{
			name: "size",
			description: "Size of every avatar and how much they overlap.",
			values: [
				{ value: "sm", description: "28px avatars.", useWhen: "table cells and dense cards" },
				{ value: "md", description: "40px avatars.", useWhen: "page headers and lists" },
				{ value: "lg", description: "48px avatars.", useWhen: "team sections where faces are the content" },
			],
			default: "md",
		},
	],
	slots: [{ name: "children", description: "Avatar elements.", required: true, acceptedTypes: ["ReactNode"] }],
	dependencies: { npm: ["class-variance-authority", "clsx", "tailwind-merge"], internal: ["lib/utils", "primitives/avatar/avatar"], peer: ["react", "react-dom"] },
	tokensUsed: ["background", "muted", "muted-foreground"],
	examples: [
		{
			title: "Reviewers with a limit",
			description: "Two people shown, two counted",
			code: '<AvatarGroup label="Reviewers" max={2}>\n  <Avatar><AvatarFallback>AL</AvatarFallback></Avatar>\n  <Avatar><AvatarFallback>GH</AvatarFallback></Avatar>\n  <Avatar><AvatarFallback>KJ</AvatarFallback></Avatar>\n  <Avatar><AvatarFallback>MR</AvatarFallback></Avatar>\n</AvatarGroup>',
			composition: ["team", "card"],
		},
		{
			title: "Total from the server",
			description: "Only the first people are loaded, but the count is complete",
			code: '<AvatarGroup label="Project members" total={48} size="sm">\n  <Avatar><AvatarFallback>AL</AvatarFallback></Avatar>\n  <Avatar><AvatarFallback>GH</AvatarFallback></Avatar>\n  <Avatar><AvatarFallback>KJ</AvatarFallback></Avatar>\n</AvatarGroup>',
			composition: ["team", "table"],
		},
	],
	ai: {
		whenToUse:
			"Use to show who belongs to something in little space: project members, reviewers, people in a document. Set a limit when the number can grow.",
		whenNotToUse:
			"Don't use for one person (use avatar). Don't use when people need names, roles or actions (use item). Don't use for logos of companies (use marketing-logo-cloud).",
		commonMistakes: [
			"A label with the count written in it: the total is added for you",
			"Showing only initials without the full names being available anywhere",
			"Wrapping the avatars in a fragment, which makes them count as one person",
			"Passing a total that includes no loaded avatars, so only a number shows",
		],
		antiPatterns: [
			{ mistake: "Using overlapping avatars as the only list of members", insteadUse: "item", why: "Faces and initials don't identify people; a list row has room for the name and role." },
			{ mistake: "Showing a single author in a group", insteadUse: "avatar", why: "The group adds a name and a count that make no sense for one person." },
		],
		relatedComponents: ["avatar", "item", "tooltip", "indicator"],
		accessibilityNotes:
			"The set has role='group' and is named by the label and the total, such as Reviewers (7). The +N avatar is read as N more. Give each picture alt text with the person's name; initials are read as letters, so add the full name as an aria-label with role='img' on an avatar that has no picture.",
	},
	tags: ["avatar-group", "avatar", "stack", "members", "team", "people", "facepile"],
};
