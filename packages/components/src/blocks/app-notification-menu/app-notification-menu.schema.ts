import type { ComponentSchemaInput } from "@hex-core/registry";

export const appNotificationMenuSchema: ComponentSchemaInput = {
	name: "app-notification-menu",
	displayName: "AppNotificationMenu",
	description:
		"Bell button with an unread count that opens a panel of notifications. An entry is text, a link, or any content you pass, such as a compact approval card. For the AppShell header.",
	category: "block",
	subcategory: "app",
	props: [
		{ name: "notifications", type: "object", required: true, description: "ReadonlyArray<{ id; title; description?; time?; href?; unread?; content? }>. content replaces the entry's own text." },
		{ name: "label", type: "string", required: false, default: "Notifications", description: "Panel heading and name of the bell button." },
		{ name: "unreadLabel", type: "string", required: false, default: "unread", description: "Word for unread entries, read by screen readers. Pass a translation when needed." },
		{ name: "emptyText", type: "ReactNode", required: false, default: "Nothing needs you right now.", description: "Shown when there are no entries." },
		{ name: "footer", type: "ReactNode", required: false, description: "Pinned below the list, e.g. a 'See all' link." },
		{ name: "open", type: "boolean", required: false, description: "Controlled open state." },
		{ name: "onOpenChange", type: "function", required: false, description: "(open: boolean) => void. Called when the panel opens or closes, e.g. to mark entries as read." },
		{ name: "className", type: "string", required: false, description: "Additional classes applied to the bell button." },
	],
	slots: [{ name: "footer", description: "Pinned below the list.", required: false, acceptedTypes: ["ReactNode"] }],
	tokensUsed: ["popover", "popover-foreground", "foreground", "muted", "muted-foreground", "border", "primary", "primary-foreground", "ring"],
	examples: [
		{
			title: "Bell with a request and an update",
			description: "One entry asks for a decision, one is news.",
			code: `import { AppNotificationMenu, ApprovalCard } from "@hex-core/components";

<AppNotificationMenu
  notifications={[
    {
      id: "scope",
      title: "Approve the scope",
      unread: true,
      content: (
        <ApprovalCard
          density="compact"
          title="Approve the scope"
          details={[{ label: "Cost cap", value: "$5.00" }]}
          onApprove={() => undefined}
          onRequestChange={() => undefined}
        />
      ),
    },
    { id: "qa", title: "QA finished", description: "18 of 18 checks passed", time: "10 min ago", href: "/jobs/12" },
  ]}
  footer={<a href="/inbox">See all</a>}
/>`,
			composition: ["app", "notifications", "approval", "header"],
		},
	],
	ai: {
		whenToUse:
			"Use in the header of an app when things happen while the person is elsewhere: requests to approve, finished work, mentions. Put what needs an answer first.",
		whenNotToUse:
			"Don't use for feedback on something the person just did (use sonner), for a full history (use app-feed or timeline), or for a list of commands (use dropdown-menu).",
		commonMistakes: [
			"Marking everything unread — the count stops meaning anything; count only what is new or waiting.",
			"Clearing the count when the panel opens while an approval still waits — an unanswered request stays unread.",
			"Listing months of history — show the latest 10 or so and link to a full page in footer.",
			"Setting href on an entry that has content — content wins and the link is ignored.",
		],
		relatedComponents: ["approval-card", "app-shell", "popover", "app-feed", "sonner"],
		accessibilityNotes:
			"The bell's name includes the unread count ('Notifications, 2 unread'). The panel is a Popover: focus moves in on open, Escape closes it and focus returns to the bell. New entries are not announced; pair with sonner when a person must hear about one at once.",
	},
	tags: ["block", "app", "notifications", "bell", "inbox", "approvals", "dashboard"],
};
