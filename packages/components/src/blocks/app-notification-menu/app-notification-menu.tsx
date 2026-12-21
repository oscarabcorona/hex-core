"use client";

import * as React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/popover/popover.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";

/** One entry in {@link AppNotificationMenu}. */
export interface AppNotification {
	/** Stable id used as the React key. */
	id: string;
	/** What happened or what is needed, in one line. */
	title: React.ReactNode;
	/** Optional second line. */
	description?: React.ReactNode;
	/** Relative or absolute time. */
	time?: React.ReactNode;
	/** Destination. Makes the whole entry a link. */
	href?: string;
	/** Counts toward the badge and shows a dot. */
	unread?: boolean;
	/** Replaces the entry's own text with richer content, e.g. a compact `<ApprovalCard>`. */
	content?: React.ReactNode;
}

/** Props for {@link AppNotificationMenu}. */
export interface AppNotificationMenuProps {
	/** Entries, newest or most urgent first. */
	notifications: ReadonlyArray<AppNotification>;
	/** Panel heading and name of the bell button. */
	label?: string;
	/** Word for unread entries, read by screen readers: "2 unread". Pass a translation when needed. */
	unreadLabel?: string;
	/** Shown when there are no entries. */
	emptyText?: React.ReactNode;
	/** Pinned below the list, e.g. a "See all" link. */
	footer?: React.ReactNode;
	/** Controlled open state. */
	open?: boolean;
	/** Called when the panel opens or closes, e.g. to mark entries as read. */
	onOpenChange?: (open: boolean) => void;
	/** Additional classes applied to the bell button. */
	className?: string;
}

/** Title, text and time of a plain entry. */
function EntryText({ entry, unreadLabel }: { entry: AppNotification; unreadLabel: string }) {
	return (
		<span className="flex gap-3">
			<span
				aria-hidden="true"
				className={cn("mt-1.5 size-2 flex-none rounded-full", entry.unread && "bg-primary")}
			/>
			<span className="flex min-w-0 flex-col gap-0.5">
				<span className="text-sm font-medium text-foreground">
					{entry.unread ? <span className="sr-only">{unreadLabel}: </span> : null}
					{entry.title}
				</span>
				{entry.description ? (
					<span className="text-pretty text-sm text-muted-foreground">{entry.description}</span>
				) : null}
				{entry.time ? <span className="text-xs text-muted-foreground">{entry.time}</span> : null}
			</span>
		</span>
	);
}

/**
 * Bell button with an unread count that opens a panel of notifications. An
 * entry is a line of text, a link, or any content you pass, so a person can
 * answer a request without leaving the page.
 */
export function AppNotificationMenu({
	notifications,
	label = "Notifications",
	unreadLabel = "unread",
	emptyText = "Nothing needs you right now.",
	footer,
	open,
	onOpenChange,
	className,
}: AppNotificationMenuProps) {
	const titleId = React.useId();
	const unread = notifications.filter((entry) => entry.unread).length;
	return (
		<Popover open={open} onOpenChange={onOpenChange}>
			<PopoverTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					aria-label={unread > 0 ? `${label}, ${unread} ${unreadLabel}` : label}
					className={cn("relative", className)}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
						className="size-5"
					>
						<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
					</svg>
					{unread > 0 ? (
						<span
							aria-hidden="true"
							className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.625rem] font-semibold tabular-nums text-primary-foreground"
						>
							{unread > 99 ? "99+" : unread}
						</span>
					) : null}
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				collisionPadding={16}
				aria-labelledby={titleId}
				className="flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-2rem))] flex-col p-0"
			>
				<h2 id={titleId} className="flex-none border-b border-border px-4 py-3 text-sm font-semibold">
					{label}
				</h2>
				{notifications.length > 0 ? (
					<ul
						// Safari does not let the keyboard scroll a list without links otherwise.
						tabIndex={0}
						aria-labelledby={titleId}
						className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
					>
						{notifications.map((entry) => (
							<li key={entry.id}>
								{entry.content ? (
									<div className="p-3">{entry.content}</div>
								) : entry.href ? (
									<a
										href={entry.href}
										className="block px-4 py-3 transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
									>
										<EntryText entry={entry} unreadLabel={unreadLabel} />
									</a>
								) : (
									<div className="px-4 py-3">
										<EntryText entry={entry} unreadLabel={unreadLabel} />
									</div>
								)}
							</li>
						))}
					</ul>
				) : (
					<p className="px-4 py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
				)}
				{footer ? <div className="flex-none border-t border-border px-4 py-3 text-sm">{footer}</div> : null}
			</PopoverContent>
		</Popover>
	);
}
