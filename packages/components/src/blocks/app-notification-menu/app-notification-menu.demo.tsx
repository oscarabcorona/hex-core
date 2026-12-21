"use client";

import { AppNotificationMenu, ApprovalCard } from "@hex-core/components";

/** AppNotificationMenu demo: a header bar with a full bell and an empty one. */
export function AppNotificationMenuDemo() {
	return (
		<div className="flex w-full max-w-lg items-center justify-between rounded-lg border border-border bg-background px-4 py-2">
			<span className="text-sm font-semibold text-foreground">Dashboard</span>
			<span className="flex items-center gap-1">
				<AppNotificationMenu label="Messages" notifications={[]} />
				<AppNotificationMenu
					notifications={[
						{
							id: "scope",
							title: "Approve the scope",
							unread: true,
							content: (
								<ApprovalCard
									density="compact"
									title="Approve the scope of the new website"
									meta="Asked 5 min ago"
									details={[{ label: "Cost cap", value: "$5.00" }]}
									onApprove={() => undefined}
									onRequestChange={() => undefined}
								/>
							),
						},
						{
							id: "qa",
							title: "QA finished",
							description: "18 of 18 checks passed",
							time: "10 min ago",
							href: "#qa",
							unread: true,
						},
						{ id: "start", title: "Build started", time: "1 h ago" },
					]}
					footer={
						<a href="#all" className="font-medium text-foreground underline underline-offset-4">
							See all
						</a>
					}
				/>
			</span>
		</div>
	);
}
