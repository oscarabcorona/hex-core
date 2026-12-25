"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * Auto-scrolling viewport for a stream of chat messages. When `autoScroll`
 * is true (default), the container pins to the bottom whenever its content
 * changes or grows, including during streaming token updates. Any scroll up
 * pauses that until the user scrolls back to the bottom, so reading earlier
 * turns doesn't fight the stream. Focusable, so the keyboard can scroll it.
 *
 * @example
 * <MessageList>
 *   {messages.map((m) => <Message key={m.id} role={m.role}>{m.content}</Message>)}
 * </MessageList>
 */
export interface MessageListProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Auto-scroll to bottom on content change (when user is already near the bottom). Default: true. */
	autoScroll?: boolean;
	children: React.ReactNode;
}

const NEAR_BOTTOM_THRESHOLD_PX = 80;

/**
 * Renders the scrolling message viewport.
 * @param props - children + autoScroll toggle
 * @returns A scrollable div that auto-pins to bottom when streaming
 */
function MessageList({
	autoScroll = true,
	className,
	children,
	...props
}: MessageListProps) {
	const ref = React.useRef<HTMLDivElement>(null);
	const stickToBottomRef = React.useRef(true);
	const lastScrollRef = React.useRef({ top: 0, height: 0 });

	const pin = React.useCallback(() => {
		const el = ref.current;
		if (!el || !stickToBottomRef.current) return;
		el.scrollTop = el.scrollHeight;
		lastScrollRef.current = { top: el.scrollTop, height: el.scrollHeight };
	}, []);

	React.useEffect(() => {
		if (autoScroll) pin();
	}, [autoScroll, children, pin]);

	// Content can also grow without a render of this list: an image loads, a tool
	// call opens, a message streams from its own state.
	React.useEffect(() => {
		const el = ref.current;
		if (!el || !autoScroll || typeof ResizeObserver === "undefined") return;
		const sizes = new ResizeObserver(pin);
		sizes.observe(el);
		for (const child of el.children) sizes.observe(child);
		const nodes = new MutationObserver((records) => {
			for (const { addedNodes, removedNodes } of records) {
				for (const node of removedNodes) if (node instanceof Element) sizes.unobserve(node);
				for (const node of addedNodes) if (node instanceof Element && node.parentNode === el) sizes.observe(node);
			}
		});
		nodes.observe(el, { childList: true });
		return () => {
			nodes.disconnect();
			sizes.disconnect();
		};
	}, [autoScroll, pin]);

	function handleScroll(event: React.UIEvent<HTMLDivElement>) {
		const { scrollTop: top, scrollHeight: height, clientHeight } = event.currentTarget;
		const last = lastScrollRef.current;
		lastScrollRef.current = { top, height };
		const distance = height - top - clientHeight;
		// Moving up is the user leaving, unless it still ends at the bottom: content
		// that shrank, or Safari bouncing back.
		const leaving = top < last.top && height >= last.height && distance > 1;
		stickToBottomRef.current = !leaving && distance < NEAR_BOTTOM_THRESHOLD_PX;
		props.onScroll?.(event);
	}

	return (
		<div
			ref={ref}
			role="log"
			aria-live="polite"
			aria-label="Messages"
			// Safari does not let the keyboard reach a scroll area on its own.
			tabIndex={0}
			className={cn(
				"flex flex-col overflow-y-auto",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
				className,
			)}
			{...props}
			onScroll={handleScroll}
		>
			{children}
		</div>
	);
}

export { MessageList };
