"use client";

import { useRef, type ReactNode } from "react";
import { useMotionContext } from "../../react/MotionConfig.js";
import { shouldReduceMotion } from "../../engine/reduced-motion.js";
import { useBrowserLayoutEffect } from "../../react/use-browser-layout-effect.js";

export interface BounceProps {
	/** Overshoot amount as a scale delta. 0.1 = bounces to 110% before settling. */
	intensity?: number;
	/** Total duration in milliseconds. */
	duration?: number;
	/** Delay before the bounce kicks in. */
	delay?: number;
	className?: string;
	children?: ReactNode;
}

/**
 * Mounts a child with an overshoot bounce — scale goes 0.7 → (1 + intensity)
 * → 1, paired with an opacity fade. Best for items landing into a layout
 * (toast notifications, primary CTA on focus). Distinct from `<Pulse>`
 * (continuous) and `<ScaleIn>` (no overshoot).
 *
 * Always renders hidden, because the server cannot know the reduced-motion
 * setting. A layout effect shows the content before the first paint when
 * reduce is active.
 */
export function Bounce({
	intensity = 0.1,
	duration = 600,
	delay = 0,
	className,
	children,
}: BounceProps) {
	const ctx = useMotionContext();
	const ref = useRef<HTMLDivElement | null>(null);
	useBrowserLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		if (shouldReduceMotion(ctx.reducedMotion)) {
			el.style.opacity = "1";
			el.style.transform = "scale(1)";
			return;
		}
		const anim = el.animate(
			[
				{ transform: "scale(0.7)", opacity: 0, offset: 0 },
				{ transform: `scale(${1 + intensity})`, opacity: 1, offset: 0.6 },
				{ transform: "scale(1)", opacity: 1, offset: 1 },
			],
			{
				duration,
				delay,
				easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
				fill: "both",
			},
		);
		return () => anim.cancel();
	}, [ctx.reducedMotion, intensity, duration, delay]);
	return (
		<div ref={ref} className={className} style={{ opacity: 0 }} data-hex-motion-hidden="">
			{children}
		</div>
	);
}
