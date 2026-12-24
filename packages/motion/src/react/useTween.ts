"use client";

import { useEffect, useRef } from "react";
import { useMotionContext } from "./MotionConfig.js";
import { useMotionValue, type MotionValue } from "./useMotionValue.js";
import { mergeTransitions, type Transition } from "../engine/keyframes.js";
import { tokenEasing } from "../engine/easing.js";
import { shouldReduceMotion } from "../engine/reduced-motion.js";

/**
 * Parse a CSS cubic-bezier string into its four control points so we
 * can interpolate manually. Returns `null` for `linear` (handled by the
 * identity path). Anything else (`ease-in-out` keyword, named CSS easing)
 * also returns `null` — consumers fall back to linear interpolation,
 * which is good enough for numeric tween display contexts (count-up).
 */
function parseCubicBezier(easing: string): [number, number, number, number] | null {
	if (easing === "linear") return null;
	const match = easing.match(
		/cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/,
	);
	if (!match) return null;
	return [
		Number.parseFloat(match[1]),
		Number.parseFloat(match[2]),
		Number.parseFloat(match[3]),
		Number.parseFloat(match[4]),
	];
}

/** Halvings used to invert x(s); 24 leave an error far below one pixel. */
const BISECTION_STEPS = 24;

/**
 * Evaluate a cubic-bezier easing at progress `t` in [0, 1]. x(s) only rises,
 * so bisection always finds the `s` for the requested x. Newton's method does
 * not: it diverges on curves with a flat start, such as `decelerate`.
 */
function bezierEasing([x1, y1, x2, y2]: [number, number, number, number], t: number): number {
	const sample = (p1: number, p2: number, s: number) =>
		((1 + 3 * p1 - 3 * p2) * s + 3 * p2 - 6 * p1) * s * s + 3 * p1 * s;
	let low = 0;
	let high = 1;
	for (let i = 0; i < BISECTION_STEPS; i++) {
		const middle = (low + high) / 2;
		if (sample(x1, x2, middle) < t) low = middle;
		else high = middle;
	}
	return sample(y1, y2, high);
}

/**
 * Numeric interpolator driven by the active `MotionConfig` clock. Returns
 * a `MotionValue<number>` that starts at `from`, eases toward `to` over
 * `transition.duration` (ms), and stays pinned at `to` once finished. When
 * only `to` changes, it moves on from the current value, not from `from`.
 *
 * Honors `prefers-reduced-motion` (snaps directly to `to`) and respects
 * the configured easing token. Subscribers re-render only when the value
 * meaningfully changes — `useMotionValueRender(value)` is the React-side
 * read.
 *
 * Used by `<CountUp>`; orthogonal to the WAAPI driver because count-ups
 * are rendered as text, not as a CSS-animated property.
 */
export function useTween(
	from: number,
	to: number,
	transition?: Transition,
): MotionValue<number> {
	const ctx = useMotionContext();
	const value = useMotionValue(from);
	// Pin the latest from/to/transition in refs so re-running the effect
	// only triggers on meaningful changes (the deps array drives that),
	// not on every render that re-creates an equivalent transition object.
	const fromRef = useRef(from);
	const toRef = useRef(to);
	const txnRef = useRef(transition);
	const startedFromRef = useRef(from);
	fromRef.current = from;
	toRef.current = to;
	txnRef.current = transition;

	// Depend on primitive transition fields rather than the merged object so
	// a parent re-rendering with an inline `transition` literal doesn't bust
	// the effect every render. The merge happens fresh inside the effect.
	const defaultsDuration = ctx.defaults.duration;
	const defaultsDelay = ctx.defaults.delay;
	const defaultsEasing = ctx.defaults.easing;
	const txnDuration = transition?.duration;
	const txnDelay = transition?.delay;
	const txnEasing = transition?.easing;

	useEffect(() => {
		const reduce = shouldReduceMotion(ctx.reducedMotion);
		const merged = mergeTransitions(ctx.defaults, txnRef.current);
		const duration = merged.duration ?? 200;
		const delay = merged.delay ?? 0;
		const easing = tokenEasing(merged.easing);
		const bezier = parseCubicBezier(easing);
		const fromChanged = startedFromRef.current !== fromRef.current;
		startedFromRef.current = fromRef.current;
		if (reduce || duration <= 0) {
			value.set(toRef.current);
			return;
		}
		const start = ctx.clock.now() + delay;
		const fromV = fromChanged ? fromRef.current : value.get();
		const toV = toRef.current;
		let cancelled = false;
		const tick = (now: number) => {
			if (cancelled) return;
			const elapsed = now - start;
			if (elapsed < 0) {
				ctx.clock.schedule(tick);
				return;
			}
			const t = Math.min(1, elapsed / duration);
			if (t === 1) {
				value.set(toV);
				return;
			}
			const eased = bezier ? bezierEasing(bezier, t) : t;
			value.set(fromV + (toV - fromV) * eased);
			ctx.clock.schedule(tick);
		};
		const cancel = ctx.clock.schedule(tick);
		return () => {
			cancelled = true;
			cancel();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		ctx.clock,
		ctx.reducedMotion,
		defaultsDuration,
		defaultsDelay,
		defaultsEasing,
		txnDuration,
		txnDelay,
		txnEasing,
		from,
		to,
		value,
	]);

	return value;
}
