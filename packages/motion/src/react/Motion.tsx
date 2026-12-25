"use client";

import {
	createElement,
	forwardRef,
	useImperativeHandle,
	useRef,
	type ComponentType,
	type CSSProperties,
	type HTMLAttributes,
	type JSX,
	type PointerEvent,
	type ReactElement,
	type Ref,
} from "react";
import {
	ANIMATE_KEYS,
	TRANSFORM_KEYS,
	mergeTransitions,
	type AnimateProps,
	type Transition,
} from "../engine/keyframes.js";
import type { RunningAnimation } from "../engine/driver.js";
import { useMotionContext } from "./MotionConfig.js";
import { shouldReduceMotion } from "../engine/reduced-motion.js";
import { resolveVariant, type VariantState, type Variants } from "./variants.js";
import { parseMotionDataAttr } from "./data-attr.js";
import { useBrowserLayoutEffect } from "./use-browser-layout-effect.js";

export interface MotionExtraProps {
	initial?: AnimateProps | string | false;
	animate?: AnimateProps | string;
	exit?: AnimateProps | string;
	transition?: Transition;
	variants?: Variants;
	whileHover?: AnimateProps;
	whileTap?: AnimateProps;
	"data-hex-motion"?: string;
}

/** Attributes of a host tag, such as `href` on `a` and `type` on `button`. */
type HostProps<T extends keyof HTMLElementTagNameMap> = T extends keyof JSX.IntrinsicElements
	? Omit<JSX.IntrinsicElements[T], keyof MotionExtraProps | "ref">
	: HTMLAttributes<HTMLElementTagNameMap[T]>;

export type MotionComponentProps<T extends keyof HTMLElementTagNameMap> = HostProps<T> &
	MotionExtraProps;

/** What the shared implementation reads; each tag's own attributes pass through. */
type AnyMotionProps = HTMLAttributes<HTMLElement> & MotionExtraProps;

/** Where a transform key returns to when `animate` does not set it. */
const TRANSFORM_REST: AnimateProps = { x: 0, y: 0, scale: 1, rotate: 0 };

/**
 * Structural compare over the closed `AnimateProps` key set, so a re-render
 * that rebuilds an equal object literal does not restart the animation.
 * @param a - One animate-prop snapshot.
 * @param b - The other animate-prop snapshot.
 * @returns `true` when every key compares equal under `===`.
 */
function shallowEqualAnimate(a: AnimateProps, b: AnimateProps): boolean {
	return ANIMATE_KEYS.every((key) => a[key] === b[key]);
}

/**
 * Copy the wanted keys that have a value.
 * @param source - State to copy from.
 * @param wanted - Decides which keys to keep.
 * @returns A new state without the other keys.
 */
function pick(source: AnimateProps, wanted: (key: keyof AnimateProps) => boolean): AnimateProps {
	// Named one by one to leave out a variant's `transition`.
	const { x, y, scale, rotate, opacity, backgroundColor, color, filter } = source;
	const copy: AnimateProps = { x, y, scale, rotate, opacity, backgroundColor, color, filter };
	for (const key of ANIMATE_KEYS) {
		if (copy[key] === undefined || !wanted(key)) delete copy[key];
	}
	return copy;
}

/**
 * Read the painted value of the keys that are plain CSS properties.
 * @param element - The animated element.
 * @returns Its current opacity, colors and filter.
 */
function readPainted(element: HTMLElement): AnimateProps {
	const { opacity, backgroundColor, color, filter } = getComputedStyle(element);
	return { opacity: Number(opacity), backgroundColor, color, filter };
}

/** Run `onFinish` when an animation ends by itself, not when it is cancelled. */
function whenFinished(animation: RunningAnimation, onFinish: () => void): void {
	animation.finished.then(onFinish, () => undefined);
}

/** Pointer state, and what the gestures have changed so far. */
interface GestureState {
	hovered: boolean;
	pressed: boolean;
	touched: Set<keyof AnimateProps>;
	/** Values from before the gesture, for keys `animate` does not set. */
	before: AnimateProps;
	running: RunningAnimation[];
}

/**
 * Coerce one of the polymorphic animate-state inputs to an object. Strings
 * are looked up in the variants map; `false` and `undefined` mean no
 * animation.
 * @param state - The raw `initial` / `animate` value.
 * @param variants - Optional variants map for string-keyed states.
 * @returns The state, or undefined when no animation should run.
 */
function resolve(
	state: AnimateProps | string | false | undefined,
	variants: Variants | undefined,
): VariantState | undefined {
	if (state === undefined || state === false) return undefined;
	if (typeof state === "string") return resolveVariant(variants, state);
	return state;
}

/**
 * Per-tag Motion factory. The `Motion` proxy at the bottom of the file
 * memoizes one of these per tag the first time it's accessed.
 *
 * Animation lifecycle:
 *   - Mount:   run `initial` to `animate`.
 *   - Update:  if the value of `animate` changes, animate to it.
 *   - Hover:   while the pointer is over the element, hold `whileHover`.
 *   - Press:   while it is pressed, hold `whileTap` on top of that.
 *
 * A new animation starts on top of the running one instead of replacing it.
 * Its missing first keyframe is then whatever is painted below, so an
 * interrupted change goes on from where it was, and properties it does not
 * touch keep their value. An endless loop does replace the running one: it
 * never finishes, and each of its rounds would start from that moving value.
 * Gestures form a second layer over `animate`, which
 * is removed once the element is back at rest.
 *
 * Layout effects schedule the animations after commit so concurrent renders
 * that get discarded never leak a stray `el.animate()` call.
 * @param tag - HTML tag name (e.g. `"div"`, `"button"`) to render.
 * @returns A `forwardRef` component bound to that tag with motion props.
 */
function makeMotionComponent(tag: string) {
	const Component = forwardRef<HTMLElement | null, AnyMotionProps>(
		function MotionComponent(props, forwardedRef) {
			const {
				initial,
				animate,
				exit: _exit,
				transition,
				variants,
				whileHover,
				whileTap,
				style,
				onPointerEnter,
				onPointerLeave,
				onPointerDown,
				onPointerUp,
				onPointerCancel,
				...rest
			} = props;
			const ctx = useMotionContext();
			const elementRef = useRef<HTMLElement | null>(null);
			useImperativeHandle<HTMLElement | null, HTMLElement | null>(
				forwardedRef,
				() => elementRef.current,
				[],
			);
			const running = useRef<RunningAnimation[]>([]);
			const lastAnimate = useRef<AnimateProps | undefined>(undefined);
			const gesture = useRef<GestureState>({
				hovered: false,
				pressed: false,
				touched: new Set(),
				before: {},
				running: [],
			});

			const initialState = resolve(initial, variants);
			const animateState = resolve(animate, variants);
			const hidesInitially = initialState?.opacity !== undefined;

			const timing = (extra?: Transition): Transition =>
				mergeTransitions(ctx.defaults, transition, extra);
			const isEndless = (extra?: Transition) => timing(extra).iterations === Infinity;

			const start = (
				el: HTMLElement,
				from: AnimateProps,
				to: AnimateProps,
				extra?: Transition,
			): RunningAnimation =>
				ctx.driver.animate(
					el,
					pick(from, () => true),
					pick(to, () => true),
					timing(extra),
					{ reduce: shouldReduceMotion(ctx.reducedMotion) },
				);

			const runAnimate = (from: AnimateProps, to: AnimateProps, extra?: Transition) => {
				const el = elementRef.current;
				if (!el) return;
				const earlier = running.current;
				const animation = start(el, from, to, extra);
				const cancelEarlier = () => {
					for (const old of earlier) old.cancel();
					running.current = running.current.filter((item) => !earlier.includes(item));
				};
				// The inline `initial.opacity` only covers the time before the
				// animation. Left in place it hides the element whenever no
				// animation holds the opacity.
				const showOwnOpacity = () => {
					if (hidesInitially) el.style.opacity = String(style?.opacity ?? "");
				};
				running.current = [...earlier, animation];
				whenFinished(animation, () => {
					if (to.opacity !== undefined) showOwnOpacity();
					cancelEarlier();
				});
				// A key that `animate` no longer sets has nothing to animate to,
				// so it goes back to its own style right away.
				const previous = lastAnimate.current;
				const dropsKey = ANIMATE_KEYS.some(
					(key) => previous?.[key] !== undefined && to[key] === undefined,
				);
				if (dropsKey || isEndless(extra)) {
					if (previous?.opacity !== undefined) showOwnOpacity();
					cancelEarlier();
				}
				lastAnimate.current = to;
			};

			const endGestures = () => {
				const state = gesture.current;
				for (const animation of state.running) animation.cancel();
				state.running = [];
				state.touched.clear();
				state.before = {};
			};

			const applyGestures = () => {
				const el = elementRef.current;
				if (!el) return;
				const state = gesture.current;
				const active = pick(
					{ ...(state.hovered && whileHover), ...(state.pressed && whileTap) },
					() => true,
				);
				const added = ANIMATE_KEYS.filter(
					(key) => active[key] !== undefined && !state.touched.has(key),
				);
				if (added.length > 0) {
					state.before = { ...pick(readPainted(el), (key) => added.includes(key)), ...state.before };
					for (const key of added) state.touched.add(key);
				}
				if (state.touched.size === 0) return;
				const atRest = pick(animateState ?? {}, () => true);
				// All transform keys share one CSS property, so touching one
				// means repeating the others.
				const moves = TRANSFORM_KEYS.some((key) => state.touched.has(key));
				const to = {
					...pick({ ...TRANSFORM_REST, ...state.before }, (key) => state.touched.has(key)),
					...pick(
						atRest,
						(key) => state.touched.has(key) || (moves && TRANSFORM_KEYS.includes(key)),
					),
					...active,
				};
				const released = !ANIMATE_KEYS.some((key) => active[key] !== undefined);
				const animation = start(el, {}, to, released ? { iterations: 1 } : undefined);
				if (!released && isEndless()) {
					for (const old of state.running) old.cancel();
					state.running = [];
				}
				state.running.push(animation);
				if (released) {
					whenFinished(animation, () => {
						if (state.running.at(-1) === animation) endGestures();
					});
				}
			};

			// Lets the effects below read the latest values without re-running
			// for each of them.
			const live = {
				runAnimate,
				applyGestures,
				endGestures,
				animateState,
				dataAttr: rest["data-hex-motion"],
			};
			const liveRef = useRef(live);
			liveRef.current = live;

			useBrowserLayoutEffect(() => {
				const { runAnimate, animateState, dataAttr } = liveRef.current;
				const preset = parseMotionDataAttr(dataAttr);
				if (preset) {
					runAnimate(preset.from, preset.to, preset.transition);
					// The preset replaces the mount animation; `animate` applies
					// from its next change.
					lastAnimate.current = animateState;
				}
				return () => {
					for (const animation of running.current) animation.cancel();
					running.current = [];
					// StrictMode mounts twice: without this the second mount would
					// see nothing to animate.
					lastAnimate.current = undefined;
					liveRef.current.endGestures();
				};
			}, []);

			useBrowserLayoutEffect(() => {
				if (!animateState) return;
				const previous = lastAnimate.current;
				if (previous && shallowEqualAnimate(previous, animateState)) return;
				runAnimate(previous ? {} : (initialState ?? {}), animateState, animateState.transition);
				applyGestures();
			});

			const setPointer = (next: Partial<Pick<GestureState, "hovered" | "pressed">>) => {
				Object.assign(gesture.current, next);
				applyGestures();
			};

			const hostStyle: CSSProperties | undefined = hidesInitially
				? { ...style, opacity: initialState.opacity }
				: style;

			return createElement(tag, {
				...rest,
				...(hidesInitially && animateState && { "data-hex-motion-hidden": "" }),
				ref: elementRef,
				style: hostStyle,
				onPointerEnter: (e: PointerEvent<HTMLElement>) => {
					setPointer({ hovered: true });
					onPointerEnter?.(e);
				},
				onPointerLeave: (e: PointerEvent<HTMLElement>) => {
					setPointer({ hovered: false, pressed: false });
					onPointerLeave?.(e);
				},
				onPointerDown: (e: PointerEvent<HTMLElement>) => {
					setPointer({ pressed: true });
					onPointerDown?.(e);
				},
				onPointerUp: (e: PointerEvent<HTMLElement>) => {
					setPointer({ pressed: false });
					onPointerUp?.(e);
				},
				onPointerCancel: (e: PointerEvent<HTMLElement>) => {
					setPointer({ hovered: false, pressed: false });
					onPointerCancel?.(e);
				},
			});
		},
	);
	Component.displayName = `Motion.${tag}`;
	return Component;
}

type MotionProxy = {
	[K in keyof HTMLElementTagNameMap]: ComponentType<
		MotionComponentProps<K> & { ref?: Ref<HTMLElementTagNameMap[K]> }
	>;
};

/**
 * Lazy proxy: each accessed tag (`Motion.div`, `Motion.button`, ...) is
 * built and cached on first use. Avoids generating 100+ components up
 * front when most apps only animate a handful of tags.
 */
const cache = new Map<string, ReturnType<typeof makeMotionComponent>>();

export const Motion: MotionProxy = new Proxy({} as MotionProxy, {
	get(_target, key: string) {
		if (typeof key !== "string") return undefined;
		const cached = cache.get(key);
		if (cached) return cached;
		const built = makeMotionComponent(key);
		cache.set(key, built);
		return built;
	},
});

/** Convenience for typed authoring: `<MotionDiv ... />`. */
export type MotionElement = ReactElement;
