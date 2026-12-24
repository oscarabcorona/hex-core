"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";

/** Props for {@link Spoiler}. */
export interface SpoilerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onToggle"> {
	/** Forwarded ref onto the root element. */
	ref?: React.Ref<HTMLDivElement>;
	/** Height in pixels the content is cut to while collapsed. */
	maxHeight?: number;
	/** Controlled expanded state. */
	open?: boolean;
	/** Initial expanded state when uncontrolled. */
	defaultOpen?: boolean;
	/** Called with the next state when the button is pressed. */
	onOpenChange?: (open: boolean) => void;
	/** Text of the button while collapsed. */
	showLabel?: string;
	/** Text of the button while expanded. */
	hideLabel?: string;
	/** Content that may be too long to show in full. */
	children?: React.ReactNode;
}

const FOCUSABLE =
	"a[href],area[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable],[tabindex]";

/**
 * Take the controls that are cut off out of the tab order, leaving the ones
 * still in view usable.
 * @param content - The element holding the content
 * @param maxHeight - Visible height in pixels
 * @returns A function that restores every control it changed
 */
function blockHiddenControls(content: HTMLElement, maxHeight: number): () => void {
	const limit = content.getBoundingClientRect().top + maxHeight;
	const blocked: Element[] = [];
	for (const control of content.querySelectorAll(FOCUSABLE)) {
		if (control.hasAttribute("inert")) continue;
		if (control.getBoundingClientRect().bottom > limit + 1) {
			control.setAttribute("inert", "");
			blocked.push(control);
		}
	}
	return () => {
		for (const control of blocked) control.removeAttribute("inert");
	};
}

/**
 * Cuts long content to a height, with a button to show the rest. The button
 * is left out when the content already fits.
 * @example
 * ```tsx
 * <Spoiler maxHeight={120}>
 *   <p>A long product description.</p>
 * </Spoiler>
 * ```
 * @returns The content followed by its toggle button.
 */
function Spoiler({
	maxHeight = 160,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	showLabel = "Show more",
	hideLabel = "Show less",
	children,
	className,
	ref,
	...props
}: SpoilerProps) {
	const contentId = React.useId();
	const contentRef = React.useRef<HTMLDivElement>(null);
	const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
	const open = openProp ?? internalOpen;
	// Null until measured. The server assumes the content is too long, which is
	// why a spoiler is used at all, so the common case has no layout shift.
	const [contentHeight, setContentHeight] = React.useState<number | null>(null);
	const overflows = contentHeight === null || contentHeight > maxHeight;
	const collapsed = overflows && !open;

	React.useLayoutEffect(() => {
		const content = contentRef.current;
		if (!content) return;
		let restore = (): void => {};
		const update = (): void => {
			restore();
			restore = collapsed ? blockHiddenControls(content, maxHeight) : () => {};
			setContentHeight(content.scrollHeight);
		};
		update();
		// Size changes cover fonts, images and wrapping; mutations cover controls
		// added without changing the size.
		const resize = new ResizeObserver(update);
		resize.observe(content);
		const mutation = new MutationObserver(update);
		mutation.observe(content, { childList: true, subtree: true });
		return () => {
			resize.disconnect();
			mutation.disconnect();
			restore();
		};
	}, [collapsed, maxHeight]);

	/**
	 * Flip the state, and keep the button in view when the page gets shorter.
	 * @param event - The click on the toggle
	 */
	function toggle(event: React.MouseEvent<HTMLButtonElement>): void {
		const button = event.currentTarget;
		const next = !open;
		if (openProp === undefined) setInternalOpen(next);
		onOpenChange?.(next);
		if (!next) requestAnimationFrame(() => button.scrollIntoView({ block: "nearest" }));
	}

	return (
		<div
			ref={ref}
			data-state={open || !overflows ? "open" : "closed"}
			className={cn("flex flex-col items-start gap-[var(--space-2,0.5rem)]", className)}
			{...props}
		>
			<div
				id={contentId}
				// `clip` rather than `hidden`: a hidden box can still be scrolled by
				// a script or a find-in-page match, with no way to scroll back.
				className={cn(
					"w-full overflow-clip transition-all duration-[var(--duration-slow,300ms)] ease-out motion-reduce:transition-none",
					collapsed && "mask-b-from-[calc(100%-2.5rem)]",
				)}
				style={{ maxHeight: collapsed ? maxHeight : (contentHeight ?? undefined) }}
			>
				{/* `flow-root` keeps child margins inside the measured height. */}
				<div ref={contentRef} className="flow-root">
					{children}
				</div>
			</div>
			{overflows ? (
				<Button
					type="button"
					variant="link"
					size="sm"
					aria-expanded={open}
					aria-controls={contentId}
					onClick={toggle}
					className="px-0"
				>
					{open ? hideLabel : showLabel}
				</Button>
			) : null}
		</div>
	);
}

export { Spoiler };
