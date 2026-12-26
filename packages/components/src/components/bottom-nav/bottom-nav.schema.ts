import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** Machine-readable spec for BottomNav. */
export const bottomNavSchema: ComponentSchemaDefinition = {
	name: "bottom-nav",
	displayName: "Bottom Nav",
	description:
		"Tab bar at the foot of a phone screen: three to five places with an icon and a short word, the current one marked, counts or dots, and an optional main button in the middle. It leaves room for the phone's edge, tells the page its height, and hides from a chosen width.",
	category: "component",
	subcategory: "navigation",
	props: [
		{
			name: "children",
			type: "ReactNode",
			required: true,
			description: "BottomNav: three to five BottomNavItem, with at most one BottomNavAction between them",
		},
		{
			name: "position",
			type: "enum",
			required: false,
			default: "fixed",
			description: "BottomNav: how the bar is placed",
			enumValues: ["fixed", "sticky", "static"],
		},
		{
			name: "hideFrom",
			type: "enum",
			required: false,
			default: "md",
			description:
				"BottomNav: window width from which the bar is hidden. For another width, use never with a class such as min-[900px]:hidden",
			enumValues: ["sm", "md", "lg", "xl", "never"],
		},
		{
			name: "aria-label",
			type: "string",
			required: false,
			default: "Main",
			description: "BottomNav: name of the navigation landmark",
		},
		{
			name: "icon",
			type: "ReactNode",
			required: false,
			description: "BottomNavItem and BottomNavAction, required there: the icon",
		},
		{
			name: "label",
			type: "string",
			required: false,
			description:
				"BottomNavItem and BottomNavAction, required there: the name. An item shows it and cuts what does not fit",
		},
		{
			name: "href",
			type: "string",
			required: false,
			description: "BottomNavItem and BottomNavAction: where the link goes. Without it, a button is rendered",
		},
		{
			name: "asChild",
			type: "boolean",
			required: false,
			default: false,
			description:
				"BottomNavItem and BottomNavAction: render the single, empty child instead, such as a router's link",
		},
		{
			name: "current",
			type: "boolean",
			required: false,
			default: false,
			description: "BottomNavItem: the place the user is in. Sets aria-current",
		},
		{
			name: "badge",
			type: "object",
			required: false,
			description:
				"BottomNavItem: a mark on the icon, { label: string; count?: number; max?: number }. Without count it is a dot, and a count of 0 hides it",
		},
		{
			name: "className",
			type: "string",
			required: false,
			description: "Additional class names, on each part",
		},
		{
			name: "ref",
			type: "object",
			required: false,
			description: "Ref to the element of each part. Needs React 19.",
		},
	],
	variants: [
		{
			name: "position",
			description: "How the bar is placed.",
			values: [
				{
					value: "fixed",
					description: "Stays at the foot of the window.",
					useWhen: "default for an app on a phone",
				},
				{
					value: "sticky",
					description: "Stays at the foot of its container and takes its own room.",
					useWhen: "the app scrolls inside a panel instead of the page",
				},
				{
					value: "static",
					description: "Sits in the flow.",
					useWhen: "the layout is a full-height flex column that already keeps the bar at its foot",
				},
			],
			default: "fixed",
		},
	],
	slots: [
		{
			name: "children",
			description: "The items, and the main button between them",
			required: true,
			acceptedTypes: ["BottomNavItem", "BottomNavAction"],
		},
	],
	dependencies: {
		npm: ["@radix-ui/react-slot", "class-variance-authority", "clsx", "tailwind-merge"],
		internal: ["primitives/button/button", "primitives/indicator/indicator", "lib/utils"],
		peer: ["react", "react-dom"],
	},
	tokensUsed: [
		"background",
		"foreground",
		"border",
		"muted",
		"muted-foreground",
		"primary",
		"primary-foreground",
		"destructive",
		"destructive-foreground",
		"ring",
	],
	examples: [
		{
			title: "App bar with a main button",
			description: "Two places on each side, and a page that leaves room for the bar",
			code: `<>
  <main className="pb-[var(--bottom-nav-height,0px)]">Page</main>
  <BottomNav aria-label="Main">
    <BottomNavItem href="/" icon={<HomeIcon />} label="Home" current />
    <BottomNavItem href="/search" icon={<SearchIcon />} label="Search" />
    <BottomNavAction icon={<PlusIcon />} label="Create" onClick={openCreate} />
    <BottomNavItem href="/inbox" icon={<InboxIcon />} label="Inbox" badge={{ count: 3, label: "3 unread" }} />
    <BottomNavItem href="/profile" icon={<UserIcon />} label="Profile" badge={{ label: "Needs attention" }} />
  </BottomNav>
</>`,
			composition: ["navigation", "mobile", "app-shell"],
		},
		{
			title: "With a router's link",
			description: "The item puts its icon and label inside the empty child",
			code: `<BottomNav aria-label="Main" hideFrom="lg">
  <BottomNavItem asChild icon={<HomeIcon />} label="Home" current={path === "/"}>
    <Link href="/" />
  </BottomNavItem>
  <BottomNavItem asChild icon={<ListIcon />} label="Tasks" current={path === "/tasks"}>
    <Link href="/tasks" />
  </BottomNavItem>
  <BottomNavItem asChild icon={<UserIcon />} label="Profile" current={path === "/profile"}>
    <Link href="/profile" />
  </BottomNavItem>
</BottomNav>`,
			composition: ["navigation", "mobile", "router"],
		},
	],
	ai: {
		whenToUse:
			"Use for the three to five main places of an app on a phone, always within reach of the thumb. Pair it with a Sidebar or a top menu from the width at which it hides.",
		whenNotToUse:
			"Don't use for actions on a selection (use ActionBar), for views inside one page (use Tabs), or for more than five places (use Sidebar or Drawer). For a main action without a bar, use FloatingActionButton.",
		commonMistakes: [
			"Not giving the page room: the bar covers the end of it. Add pb-[var(--bottom-nav-height,0px)] to the page, and scroll-padding-bottom with the same value to the scrolling element so that focus is not hidden under the bar",
			"Leaving out viewport-fit=cover in the viewport meta tag, so the phone reports no safe area",
			"A badge label that is only the number: write what it counts, such as \"3 unread\"",
			"Putting text or icons in the child of asChild: it must be empty, since the item fills it",
			"An uneven number of items around the main button, which moves it out of the middle",
			"Something else at the foot of the screen, such as an ActionBar, FloatingActionButton, BackToTop or a bottom NoticeBar: they cover each other. Raise the other one by the bar's height, for example bottom-[calc(var(--bottom-nav-height,0px)+1.5rem)]",
			"Hiding the bar on wide screens without another way to the same places",
		],
		antiPatterns: [
			{
				mistake: "Using BottomNav to switch panels inside a page",
				insteadUse: "tabs",
				why: "The bar is a navigation landmark for the whole app. Tabs ties each tab to its panel.",
			},
			{
				mistake: "Using BottomNav with seven places",
				insteadUse: "sidebar",
				why: "The targets get too narrow and the words are cut. A drawer or sidebar has room for them.",
			},
		],
		relatedComponents: ["sidebar", "tabs", "floating-action-button", "action-bar", "navigation-menu"],
		accessibilityNotes:
			"A nav landmark with a list. The current place has aria-current (page on a link, true on a button), and is marked by a filled shape and bolder text, not only by color. A badge is read after the label, such as \"Inbox 3 unread\", and is not announced when it changes. A label that is cut on screen is still read in full. Items are at least 56px high.",
	},
	tags: ["navigation", "mobile", "tab bar", "bottom bar", "phone", "app shell"],
};
