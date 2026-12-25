"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";

/** Props for {@link BackToTop}. */
export interface BackToTopProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	/** Scrolling element to watch. Defaults to the window. */
	container?: React.RefObject<HTMLElement | null>;
	/** Pixels scrolled before the button appears. */
	threshold?: number;
	/** Element that gets focus after the jump. Defaults to the container, or the page body. */
	focusTarget?: React.RefObject<HTMLElement | null>;
	/** Accessible name of the button. */
	label?: string;
	/** Ref to the button. Null while it is hidden. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Focus an element without scrolling to it. One that can't take focus is made
 * focusable until it loses it.
 * @param element - Element to focus.
 */
function focusQuietly(element: HTMLElement) {
	if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) {
		const outline = element.style.outline;
		element.tabIndex = -1;
		element.style.outline = "none";
		element.addEventListener(
			"blur",
			() => {
				element.removeAttribute("tabindex");
				element.style.outline = outline;
			},
			{ once: true },
		);
	}
	element.focus({ preventScroll: true });
}

/**
 * Button that appears after scrolling down and returns to the top.
 *
 * Scrolling is smooth unless the user prefers reduced motion. The button
 * disappears at the top, so focus moves to the start of the content instead
 * of being lost.
 * @returns The button, or `null` near the top.
 */
function BackToTop({
	container,
	threshold = 300,
	focusTarget,
	label = "Back to top",
	className,
	children,
	onClick,
	type = "button",
	...props
}: BackToTopProps) {
	const [visible, setVisible] = React.useState(false);

	React.useEffect(() => {
		const scroller = container?.current;
		if (container && !scroller) return;
		const source = scroller ?? window;
		const update = () => setVisible((scroller ? scroller.scrollTop : window.scrollY) > threshold);
		update();
		source.addEventListener("scroll", update, { passive: true });
		return () => source.removeEventListener("scroll", update);
	}, [container, threshold]);

	if (!visible) return null;

	return (
		<Button
			variant="outline"
			size={children === undefined ? "icon" : "default"}
			{...props}
			type={type}
			aria-label={children === undefined ? label : props["aria-label"]}
			className={cn(
				"bottom-6 end-6 z-40 rounded-full shadow-md hover:shadow-lg motion-reduce:transition-none",
				"animate-in fade-in-0 motion-reduce:animate-none",
				container ? "absolute" : "fixed",
				className,
			)}
			onClick={(event) => {
				onClick?.(event);
				if (event.defaultPrevented) return;
				const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
				(container?.current ?? window).scrollTo({
					top: 0,
					behavior: reduced ? "instant" : "smooth",
				});
				focusQuietly(focusTarget?.current ?? container?.current ?? document.body);
			}}
		>
			{children ?? (
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<path d="M12 19V5M5 12l7-7 7 7" />
				</svg>
			)}
		</Button>
	);
}

export { BackToTop };
