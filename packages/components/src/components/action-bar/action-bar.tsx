"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";

const actionBarVariants = cva(
	[
		"z-40 flex w-fit max-w-[calc(100vw-2rem)] flex-wrap items-center gap-[var(--gap-sm,0.5rem)] rounded-md border border-foreground/[0.08] bg-popover p-[var(--space-2,0.5rem)] text-sm text-popover-foreground shadow-lg",
		"animate-in fade-in-0 slide-in-from-bottom-2 duration-[var(--duration-normal,200ms)] ease-out motion-reduce:animate-none",
	].join(" "),
	{
		variants: {
			position: {
				fixed: "fixed inset-x-0 bottom-4 mx-auto",
				sticky: "sticky bottom-4 mx-auto",
				static: "static",
			},
		},
		defaultVariants: { position: "fixed" },
	},
);

/** Props for {@link ActionBar}. */
export interface ActionBarProps
	extends
		Omit<React.HTMLAttributes<HTMLDivElement>, "role">,
		VariantProps<typeof actionBarVariants> {
	/** Number of selected items. The bar shows while it is above zero. */
	count: number;
	/** Called by the clear button, and by Escape while focus is in the bar. */
	onClear?: () => void;
	/** Builds the visible count text, for other wording or languages. */
	formatCount?: (count: number) => string;
	/** Text added to the count in the announcement, telling where to go next. */
	announcement?: string;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/**
	 * Element to focus when the bar goes away while focused and the element the
	 * user came from is gone too, such as a deleted row. The list is a good choice.
	 */
	returnFocusRef?: React.RefObject<HTMLElement | null>;
	/** Ref to the bar. Null while nothing is selected. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Default count text.
 * @param count - Number of selected items.
 * @returns English text such as "3 selected".
 */
const defaultFormatCount = (count: number) => `${count} selected`;

/**
 * Bar of bulk actions that appears once items are selected.
 *
 * It is announced politely and never takes focus. If it disappears while
 * focus is inside, focus goes back to where the user came from, else to
 * `returnFocusRef`, else to the bar's place in the page.
 * @example
 * ```tsx
 * <ActionBar count={selected.length} onClear={clear}>
 *   <Button size="sm">Archive</Button>
 * </ActionBar>
 * ```
 * @returns A named group of actions, plus an always-present status region.
 */
function ActionBar({
	count,
	onClear,
	formatCount = defaultFormatCount,
	announcement = "Bulk actions available.",
	clearLabel = "Clear selection",
	returnFocusRef,
	position,
	className,
	children,
	onFocusCapture,
	onBlur,
	onKeyDown,
	"aria-label": ariaLabel = "Bulk actions",
	...props
}: ActionBarProps) {
	const open = count > 0;
	const cameFrom = React.useRef<HTMLElement | null>(null);
	const hadFocus = React.useRef(false);
	/** Last element focused in the bar, or in a menu it opened elsewhere in the page. */
	const lastInside = React.useRef<EventTarget | null>(null);
	const statusRef = React.useRef<HTMLSpanElement>(null);

	React.useEffect(() => {
		if (open || !hadFocus.current) return;
		hadFocus.current = false;
		const current = document.activeElement;
		if (current !== null && current !== document.body) return;
		for (const element of [cameFrom.current, returnFocusRef?.current, statusRef.current]) {
			element?.focus();
			// An element that is gone, hidden or disabled does not take focus.
			if (element && document.activeElement === element) return;
		}
	}, [open, returnFocusRef]);

	return (
		<>
			{/* Focusable as a last resort, so that Tab goes on from here and not from the top of the page. */}
			<span ref={statusRef} role="status" tabIndex={-1} className="sr-only">
				{open ? `${formatCount(count)}. ${announcement}` : ""}
			</span>
			{open && (
				<div
					{...props}
					role="group"
					aria-label={ariaLabel}
					className={cn(actionBarVariants({ position }), className)}
					// Capture, since a menu may move focus again while it handles the event.
					onFocusCapture={(event) => {
						onFocusCapture?.(event);
						const from = event.relatedTarget;
						const fromInside = from === lastInside.current || event.currentTarget.contains(from);
						if (from instanceof HTMLElement && !fromInside) cameFrom.current = from;
						lastInside.current = event.target;
						hadFocus.current = true;
					}}
					onBlur={(event) => {
						// No new target means the window lost focus or the element is
						// going away: focus is still ours to give back.
						if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
							hadFocus.current = false;
						}
						onBlur?.(event);
					}}
					onKeyDown={(event) => {
						onKeyDown?.(event);
						if (event.key !== "Escape" || event.defaultPrevented || !onClear) return;
						event.preventDefault();
						onClear();
					}}
				>
					<span className="px-[var(--space-2,0.5rem)] font-medium tabular-nums">
						{formatCount(count)}
					</span>
					{children}
					{onClear && (
						<Button variant="ghost" size="icon" aria-label={clearLabel} onClick={onClear}>
							<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								aria-hidden="true"
							>
								<path d="M18 6 6 18M6 6l12 12" />
							</svg>
						</Button>
					)}
				</div>
			)}
		</>
	);
}

export { ActionBar };
