"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useMotionContext } from "../../react/MotionConfig.js";
import { shouldReduceMotion } from "../../engine/reduced-motion.js";

export interface MarqueeProps {
	/** Travel direction. Defaults to "left" (RTL scroll). */
	direction?: "left" | "right" | "up" | "down";
	/** Duration of one full cycle in milliseconds. Lower = faster. */
	speed?: number;
	/** Pause when the user hovers the marquee. Defaults to true. */
	pauseOnHover?: boolean;
	/** Gap between the duplicated track halves, in pixels. */
	gap?: number;
	className?: string;
	children?: ReactNode;
}

const FOCUSABLE =
	"a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]";

/** What keeps the marquee still. */
interface HoldState {
	hover: boolean;
	/** The element that received focus. */
	focus: Element | null;
}

/**
 * Whether the marquee has to stand still.
 * @param state - The hover flag and the last focused element
 * @returns True while hovered, or while that element still has focus
 */
function isHeld({ hover, focus }: HoldState): boolean {
	return hover || (focus?.matches(":focus") ?? false);
}

/**
 * Infinite marquee. Duplicates children once and translates the inner
 * track so the seam between the two copies stays invisible. WAAPI
 * animation runs with `iterations: Infinity`. Pauses while something in it
 * has focus, and when hovered, so users can read the content. The second
 * copy is hidden from screen readers and out of the tab order.
 *
 * Reduced-motion mode renders both copies static (no animation
 * scheduled) — the content is still readable, just not scrolling.
 */
export function Marquee({
	direction = "left",
	speed = 20000,
	pauseOnHover = true,
	gap = 0,
	className,
	children,
}: MarqueeProps) {
	const ctx = useMotionContext();
	const trackRef = useRef<HTMLDivElement | null>(null);
	// Hold the running animation in a ref, not state — pause/play handlers
	// only need the imperative reference, not a re-render trigger. State
	// would have churned a render on every mount/cancel cycle.
	const animationRef = useRef<Animation | null>(null);
	const copyRef = useRef<HTMLDivElement | null>(null);
	const heldRef = useRef<HoldState>({ hover: false, focus: null });
	const isHorizontal = direction === "left" || direction === "right";
	useEffect(() => {
		const el = trackRef.current;
		if (!el) return;
		if (shouldReduceMotion(ctx.reducedMotion)) return;
		const axis = isHorizontal ? "X" : "Y";
		// The second copy sits after the first, which is to the left of it in a
		// right-to-left page. The track may only move toward the other side, or
		// it leaves a gap. One period is half the track plus half the gap.
		const flipped = isHorizontal && getComputedStyle(el).direction === "rtl";
		const rest = `translate${axis}(0)`;
		const shifted = `translate${axis}(calc(${flipped ? "" : "-"}1 * (50% + ${gap / 2}px)))`;
		const leavesRest = (direction === "left" || direction === "up") !== flipped;
		const frames = leavesRest ? [rest, shifted] : [shifted, rest];
		const anim = el.animate(frames.map((transform) => ({ transform })), {
			duration: speed,
			easing: "linear",
			iterations: Infinity,
		});
		animationRef.current = anim;
		if (isHeld(heldRef.current)) anim.pause();
		return () => {
			animationRef.current = null;
			anim.cancel();
		};
	}, [ctx.reducedMotion, direction, speed, gap, isHorizontal]);
	// Not `inert`, which would also stop mouse clicks on the copied links.
	useEffect(() => {
		for (const el of copyRef.current?.querySelectorAll(FOCUSABLE) ?? []) {
			el.setAttribute("tabindex", "-1");
		}
	});
	const hold = (change: Partial<HoldState>) => {
		Object.assign(heldRef.current, change);
		if (isHeld(heldRef.current)) animationRef.current?.pause();
		else animationRef.current?.play();
	};
	// Removing the focused element sends no blur event, and a child that
	// updates by itself does not render the marquee again.
	useEffect(() => {
		const el = trackRef.current;
		if (!el) return;
		const observer = new MutationObserver(() => {
			if (!isHeld(heldRef.current)) animationRef.current?.play();
		});
		observer.observe(el, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, []);
	return (
		<div
			className={className}
			style={{ overflow: "hidden" }}
			onMouseEnter={pauseOnHover ? () => hold({ hover: true }) : undefined}
			onMouseLeave={pauseOnHover ? () => hold({ hover: false }) : undefined}
			onFocus={(event) => hold({ focus: event.target })}
			onBlur={() => hold({ focus: null })}
		>
			<div
				ref={trackRef}
				style={{
					display: "flex",
					flexDirection: isHorizontal ? "row" : "column",
					gap,
					width: isHorizontal ? "max-content" : undefined,
					height: !isHorizontal ? "max-content" : undefined,
				}}
			>
				<div style={{ display: "flex", flexDirection: isHorizontal ? "row" : "column", gap }}>
					{children}
				</div>
				<div
					ref={copyRef}
					style={{ display: "flex", flexDirection: isHorizontal ? "row" : "column", gap }}
					aria-hidden="true"
				>
					{children}
				</div>
			</div>
		</div>
	);
}
