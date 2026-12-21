"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Badge } from "../../primitives/badge/badge.js";
import { Button } from "../../primitives/button/button.js";

export interface PreviewCardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title" | "onSelect"> {
	/** The picture — an `<img>` or your framework's image component. */
	image: React.ReactNode;
	/** Name of the item. */
	title: React.ReactNode;
	/** Short words that describe the item, shown as badges. */
	tags?: readonly string[];
	/** Name of the tag list for screen readers. */
	tagsLabel?: string;
	/** Why this item was suggested, in one sentence. */
	reason?: React.ReactNode;
	/** Heading of the reason. */
	reasonLabel?: string;
	/** Small text beside the title, e.g. a match score or a date. */
	meta?: React.ReactNode;
	/** Whether the item is the chosen one. */
	selected?: boolean;
	/** When provided, the card shows a choose button. Called with the next state. */
	onSelectedChange?: (selected: boolean) => void;
	/** Text of the choose button. */
	selectLabel?: string;
	/** Text of the choose button once selected. */
	selectedLabel?: string;
	/** Extra controls beside the choose button, e.g. a preview link. */
	actions?: React.ReactNode;
	/** Width divided by height of the picture. */
	ratio?: number;
}

/**
 * A picture-first card for choosing between designs, templates or files:
 * preview on top, then name, tags and the reason it was suggested. Pass
 * `onSelectedChange` to let the person pick it.
 * @returns An article with the preview and its details.
 */
function PreviewCard({
	image,
	title,
	tags = [],
	tagsLabel = "Tags",
	reason,
	reasonLabel = "Why it fits",
	meta,
	selected = false,
	onSelectedChange,
	selectLabel = "Choose",
	selectedLabel = "Chosen",
	actions,
	ratio = 4 / 3,
	className,
	...rest
}: PreviewCardProps) {
	const titleId = React.useId();
	const buttonId = React.useId();
	return (
		<article
			aria-labelledby={titleId}
			data-selected={selected ? "" : undefined}
			className={cn(
				"flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out",
				"data-[selected]:border-primary data-[selected]:ring-1 data-[selected]:ring-primary",
				className,
			)}
			{...rest}
		>
			<div
				className="relative overflow-hidden border-b border-border bg-muted [&_img]:size-full [&_img]:object-cover [&_img]:object-top"
				style={{ aspectRatio: ratio }}
			>
				{image}
			</div>
			<div className="flex flex-1 flex-col gap-3 p-4">
				<div className="flex items-baseline justify-between gap-3">
					<h3 id={titleId} className="min-w-0 text-base font-semibold text-foreground">
						{title}
					</h3>
					{meta ? (
						<span className="flex-none text-xs tabular-nums text-muted-foreground">{meta}</span>
					) : null}
				</div>
				{tags.length > 0 ? (
					<ul aria-label={tagsLabel} className="flex flex-wrap gap-1.5">
						{tags.map((tag) => (
							<li key={tag}>
								<Badge variant="secondary">{tag}</Badge>
							</li>
						))}
					</ul>
				) : null}
				{reason ? (
					<p className="text-pretty text-sm text-muted-foreground">
						<span className="font-medium text-foreground">{reasonLabel}: </span>
						{reason}
					</p>
				) : null}
				{onSelectedChange || actions ? (
					<div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
						{onSelectedChange ? (
							<Button
								id={buttonId}
								size="sm"
								variant={selected ? "default" : "outline"}
								aria-pressed={selected}
								aria-labelledby={`${buttonId} ${titleId}`}
								onClick={() => onSelectedChange(!selected)}
							>
								{selected ? selectedLabel : selectLabel}
							</Button>
						) : null}
						{actions}
					</div>
				) : null}
			</div>
		</article>
	);
}
PreviewCard.displayName = "PreviewCard";

export { PreviewCard };
