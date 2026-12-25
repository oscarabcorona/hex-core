"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Loading } from "../../primitives/loading/loading.js";

/** Props for {@link LoadingOverlay}. */
export interface LoadingOverlayProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Whether the covered content is loading. */
	loading: boolean;
	/** Milliseconds to wait before covering the content, so short loads don't flash. */
	delay?: number;
	/** Status announced to screen readers when the cover appears. */
	label?: string;
	/** Visual shown on the cover. Decorative: `label` carries the meaning. */
	indicator?: React.ReactNode;
	/** Ref to the outer element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Covers its children while they load. The children stay mounted, keep their
 * size and state, and can't be focused, clicked or read until loading ends.
 *
 * `aria-busy` is set as soon as `loading` is true. The cover and `inert` wait
 * for `delay`. Focus that was inside goes back once the cover lifts.
 * @returns A positioned wrapper around the children.
 */
function LoadingOverlay({
	loading,
	delay = 0,
	label = "Loading…",
	indicator,
	className,
	children,
	...props
}: LoadingOverlayProps) {
	const [elapsed, setElapsed] = React.useState(false);
	const lostFocus = React.useRef<HTMLElement | null>(null);
	const visible = loading && (delay <= 0 || elapsed);

	React.useEffect(() => {
		if (!loading || delay <= 0) return;
		const timer = setTimeout(() => setElapsed(true), delay);
		return () => {
			clearTimeout(timer);
			setElapsed(false);
		};
	}, [loading, delay]);

	// React 18 drops a boolean `inert` prop, so it is set on the element. That makes
	// the browser drop focus: note who had it first, then hand it back once the
	// cover lifts, unless the user has moved on.
	const setContent = React.useCallback(
		(content: HTMLDivElement | null) => {
			if (!content) return;
			if (visible) {
				const focused = document.activeElement;
				lostFocus.current =
					focused instanceof HTMLElement && content.contains(focused) ? focused : null;
			}
			content.toggleAttribute("inert", visible);
		},
		[visible],
	);

	React.useEffect(() => {
		if (!visible) return;
		return () => {
			const current = document.activeElement;
			if (current === null || current === document.body) lostFocus.current?.focus();
		};
	}, [visible]);

	return (
		<div {...props} className={cn("relative", className)}>
			<div ref={setContent} aria-busy={loading}>
				{children}
			</div>
			{/* Outside the busy region, because some screen readers mute live
			    regions inside it. Always mounted, so changes are announced. */}
			<span role="status" className="sr-only">
				{visible ? label : ""}
			</span>
			{visible && (
				<div
					aria-hidden="true"
					data-loading-overlay=""
					className={cn(
						"absolute inset-0 z-10 grid place-items-center overflow-hidden rounded-[inherit] bg-background/80 p-[var(--space-4,1rem)] backdrop-blur-sm",
						"animate-in fade-in-0 duration-[var(--duration-normal,200ms)] motion-reduce:animate-none",
					)}
				>
					{indicator ?? <Loading variant="card" rows={1} label="" className="max-w-xs shadow-md" />}
				</div>
			)}
		</div>
	);
}

export { LoadingOverlay };
