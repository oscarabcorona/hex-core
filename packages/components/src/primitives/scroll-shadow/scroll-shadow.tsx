"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Physical edges that still have content beyond them. */
interface ScrollEdges {
	top: boolean;
	bottom: boolean;
	left: boolean;
	right: boolean;
}

/** Props for {@link ScrollShadow}. */
export interface ScrollShadowProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Direction the content scrolls in. */
	orientation?: "vertical" | "horizontal" | "both";
	/** Length of the fade in pixels. */
	size?: number;
	/** Ref to the scrolling element, for reading or setting its scroll position. */
	viewportRef?: React.Ref<HTMLDivElement>;
	/** Ref to the outer element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

const NO_EDGES: ScrollEdges = { top: false, bottom: false, left: false, right: false };

const OVERFLOW_CLASS = {
	vertical: "overflow-x-hidden overflow-y-auto",
	horizontal: "overflow-x-auto overflow-y-hidden",
	both: "overflow-auto",
} as const;

/**
 * Work out which edges hide more content. A 1px tolerance absorbs the
 * fractional scroll offsets browsers report on zoomed pages.
 * @param element - The scrolling element.
 * @param orientation - Direction it scrolls in.
 * @returns The edges that need a fade.
 */
function readEdges(
	element: HTMLElement,
	orientation: NonNullable<ScrollShadowProps["orientation"]>,
): ScrollEdges {
	const maxTop = element.scrollHeight - element.clientHeight;
	const maxLeft = element.scrollWidth - element.clientWidth;
	const vertical = orientation !== "horizontal" && maxTop > 1;
	const horizontal = orientation !== "vertical" && maxLeft > 1;
	// Right-to-left scrollers count from 0 down to -maxLeft.
	const rtl = getComputedStyle(element).direction === "rtl";
	const left = rtl ? maxLeft + element.scrollLeft : element.scrollLeft;
	return {
		top: vertical && element.scrollTop > 1,
		bottom: vertical && element.scrollTop < maxTop - 1,
		left: horizontal && left > 1,
		right: horizontal && left < maxLeft - 1,
	};
}

/**
 * Build the mask for the current edges. Fading the content itself, rather
 * than painting a color on top, works on any background.
 * @param edges - Edges to fade.
 * @param size - Fade length in pixels.
 * @returns Mask styles, or `undefined` when nothing is hidden.
 */
function maskStyle(edges: ScrollEdges, size: number): React.CSSProperties | undefined {
	const layer = (direction: string, start: boolean, end: boolean) =>
		`linear-gradient(${direction}, ${start ? "transparent" : "black"}, black ${size}px, black calc(100% - ${size}px), ${end ? "transparent" : "black"})`;
	const layers: string[] = [];
	if (edges.top || edges.bottom) layers.push(layer("to bottom", edges.top, edges.bottom));
	if (edges.left || edges.right) layers.push(layer("to right", edges.left, edges.right));
	if (layers.length === 0) return undefined;
	return { maskImage: layers.join(", "), maskComposite: "intersect" };
}

/**
 * Scroll area that fades its edges only while there is more to see that way.
 *
 * Limit its size with `className` (`max-h-64`, `w-full`). When the content
 * overflows, the area becomes a tab stop so arrow keys can scroll it: give it
 * an `aria-label` or `aria-labelledby`.
 * @returns An outer frame around the scrolling element.
 */
function ScrollShadow({
	orientation = "vertical",
	size = 24,
	viewportRef,
	className,
	children,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	...props
}: ScrollShadowProps) {
	const scrollerRef = React.useRef<HTMLDivElement>(null);
	const contentRef = React.useRef<HTMLDivElement>(null);
	const [edges, setEdges] = React.useState(NO_EDGES);
	const scrollable = edges.top || edges.bottom || edges.left || edges.right;
	const named = ariaLabel !== undefined || ariaLabelledby !== undefined;

	React.useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
		viewportRef,
		() => scrollerRef.current,
	);

	React.useEffect(() => {
		const scroller = scrollerRef.current;
		const content = contentRef.current;
		if (!scroller || !content) return;
		const update = () => {
			const next = readEdges(scroller, orientation);
			setEdges((current) =>
				current.top === next.top &&
				current.bottom === next.bottom &&
				current.left === next.left &&
				current.right === next.right
					? current
					: next,
			);
		};
		update();
		scroller.addEventListener("scroll", update, { passive: true });
		const observer = new ResizeObserver(update);
		observer.observe(scroller);
		observer.observe(content);
		return () => {
			scroller.removeEventListener("scroll", update);
			observer.disconnect();
		};
	}, [orientation]);

	return (
		<div
			{...props}
			className={cn(
				"flex min-h-0 min-w-0 flex-col rounded-md transition-shadow duration-[var(--duration-normal,200ms)] ease-out",
				"has-[>[data-scroll-viewport]:focus-visible]:ring-2 has-[>[data-scroll-viewport]:focus-visible]:ring-ring has-[>[data-scroll-viewport]:focus-visible]:ring-offset-2",
				// High contrast mode removes the ring. Tailwind 3 has no solid outline class.
				"forced-colors:has-[>[data-scroll-viewport]:focus-visible]:[outline:2px_solid_CanvasText]",
				className,
			)}
		>
			<div
				ref={scrollerRef}
				data-scroll-viewport=""
				data-shadow-top={edges.top || undefined}
				data-shadow-bottom={edges.bottom || undefined}
				data-shadow-left={edges.left || undefined}
				data-shadow-right={edges.right || undefined}
				role={named ? "region" : undefined}
				aria-label={ariaLabel}
				aria-labelledby={ariaLabelledby}
				tabIndex={scrollable ? 0 : undefined}
				className={cn("min-h-0 flex-1 outline-none", OVERFLOW_CLASS[orientation])}
				style={maskStyle(edges, size)}
			>
				<div ref={contentRef} className={cn(orientation !== "vertical" && "w-max min-w-full")}>
					{children}
				</div>
			</div>
		</div>
	);
}

export { ScrollShadow };
