"use client";

import {
	Children,
	cloneElement,
	isValidElement,
	useEffect,
	useReducer,
	useRef,
	version,
	type ReactElement,
	type ReactNode,
	type Ref,
} from "react";
import { mergeTransitions, type AnimateProps, type Transition } from "../engine/keyframes.js";
import type { RunningAnimation } from "../engine/driver.js";
import { useMotionContext } from "./MotionConfig.js";
import { shouldReduceMotion } from "../engine/reduced-motion.js";
import { useBrowserLayoutEffect } from "./use-browser-layout-effect.js";

interface MotionLikeProps {
	exit?: AnimateProps | string;
	transition?: Transition;
	ref?: Ref<HTMLElement>;
	"data-hex-motion-presence-leaving"?: boolean;
}

interface TrackedChild {
	key: string;
	element: ReactElement<MotionLikeProps>;
	leaving: boolean;
}

/** A leaver's running exit, kept until it ends or its key comes back. */
interface Exit {
	animation?: RunningAnimation;
	timer: ReturnType<typeof setTimeout>;
}

const REF_IS_A_PROP = Number.parseInt(version, 10) >= 19;

/**
 * Tell a ref apart from any other value.
 * @param value - The value found under `ref`.
 * @returns Whether it is a callback or object ref.
 */
function isRef(value: unknown): value is Ref<HTMLElement> {
	return (
		typeof value === "function" ||
		(typeof value === "object" && value !== null && "current" in value)
	);
}

/**
 * Read the ref a consumer put on a child. React 19 keeps it in the props and
 * warns about `element.ref`; React 18 does the opposite.
 * @param element - The child element.
 * @returns Its ref, if any.
 */
function childRef(element: ReactElement<MotionLikeProps>): Ref<HTMLElement> | undefined {
	const ref: unknown = REF_IS_A_PROP ? element.props.ref : Reflect.get(element, "ref");
	return isRef(ref) ? ref : undefined;
}

/**
 * Build a callback ref that reports the node and keeps the consumer's ref
 * working, including a React 19 ref that returns a cleanup function.
 * @param ref - The consumer's ref.
 * @param onNode - Receives the node, or null when it detaches.
 * @returns A callback ref for the cloned child.
 */
function withNode(
	ref: Ref<HTMLElement> | undefined,
	onNode: (node: HTMLElement | null) => void,
): (node: HTMLElement | null) => void {
	let cleanup: (() => void) | undefined;
	return (node) => {
		onNode(node);
		if (typeof ref === "function") {
			if (node === null && cleanup) {
				cleanup();
				cleanup = undefined;
				return;
			}
			const result: unknown = ref(node);
			cleanup = typeof result === "function" ? () => void result() : undefined;
		} else if (ref) {
			Reflect.set(ref, "current", node);
		}
	};
}

/**
 * List the element children with a key each. A child without one gets its
 * position as the key, which is stable for `{open && <Panel />}`.
 * @param children - The children of `Presence`.
 * @returns The current children, none of them leaving.
 */
function toTracked(children: ReactNode): TrackedChild[] {
	const tracked: TrackedChild[] = [];
	Children.forEach(children, (child, index) => {
		if (!isValidElement<MotionLikeProps>(child)) return;
		tracked.push({ key: child.key ?? `.${index}`, element: child, leaving: false });
	});
	return tracked;
}

/**
 * Put the leavers back between the current children, each after the sibling
 * it used to follow.
 * @param previous - What was on screen, in order.
 * @param current - The current children.
 * @param toLeaver - Prepares a removed child, or returns null to drop it.
 * @returns The list to render.
 */
function mergeLeavers(
	previous: readonly TrackedChild[],
	current: readonly TrackedChild[],
	toLeaver: (child: TrackedChild) => TrackedChild | null,
): TrackedChild[] {
	const merged = [...current];
	const currentKeys = new Set(current.map((child) => child.key));
	let sibling: string | undefined;
	for (const child of previous) {
		if (!currentKeys.has(child.key)) {
			const leaver = toLeaver(child);
			if (!leaver) continue;
			const after = merged.findIndex((item) => item.key === sibling);
			merged.splice(after + 1, 0, leaver);
		}
		sibling = child.key;
	}
	return merged;
}

/**
 * Tracks its children and defers unmount until the per-child `exit`
 * animation finishes. Give each child a `key` when there is more than one:
 * without it a child is known by its position only.
 *
 * Exit lifecycle:
 *   1. A child disappears from `children`. Presence keeps rendering a clone
 *      of it, in the same place, marked `data-hex-motion-presence-leaving`.
 *   2. After commit it runs the exit animation through the active
 *      MotionConfig driver. Re-renders leave a running exit alone.
 *   3. When the animation ends, Presence drops the child. If the key comes
 *      back first, the exit is cancelled and the child stays.
 *
 * A safety timer (2× the requested duration, min 1s) covers a child that
 * renders no DOM or never forwards its ref.
 *
 * An `exit` given as a variant name unmounts at once: pass an object.
 * @param props - React children. Each may supply its own `exit` /
 *                `transition` props.
 * @param props.children - The React subtree to track for exits.
 * @returns The subtree with leavers held until they animate out.
 */
export function Presence({ children }: { children?: ReactNode }) {
	const ctx = useMotionContext();
	const [, rerender] = useReducer((count: number) => count + 1, 0);
	// What the last commit showed. Written in effects only.
	const shownRef = useRef<TrackedChild[]>([]);
	const nodesRef = useRef(new Map<string, HTMLElement>());
	const exitsRef = useRef(new Map<string, Exit>());

	const shown = mergeLeavers(shownRef.current, toTracked(children), (child) => {
		const { exit } = child.element.props;
		if (!exit || typeof exit === "string" || shouldReduceMotion(ctx.reducedMotion)) return null;
		if (child.leaving) return child;
		const element = cloneElement(child.element, {
			"data-hex-motion-presence-leaving": true,
			ref: withNode(childRef(child.element), (node) => {
				if (node) nodesRef.current.set(child.key, node);
				else nodesRef.current.delete(child.key);
			}),
		});
		return { key: child.key, element, leaving: true };
	});

	useBrowserLayoutEffect(() => {
		shownRef.current = shown;
		const exits = exitsRef.current;
		const leaving = new Set(shown.filter((child) => child.leaving).map((child) => child.key));
		for (const [key, exit] of exits) {
			if (leaving.has(key)) continue;
			exits.delete(key);
			clearTimeout(exit.timer);
			exit.animation?.cancel();
		}
		for (const { key, element, leaving: isLeaving } of shown) {
			if (!isLeaving || exits.has(key)) continue;
			const { exit: exitState, transition } = element.props;
			if (typeof exitState !== "object") continue;
			const merged = mergeTransitions(ctx.defaults, transition);
			const remove = () => {
				if (exits.get(key) !== exit) return;
				exits.delete(key);
				clearTimeout(exit.timer);
				shownRef.current = shownRef.current.filter((child) => child.key !== key);
				rerender();
			};
			const expected = (merged.duration ?? 200) + (merged.delay ?? 0);
			const exit: Exit = { timer: setTimeout(remove, Math.max(1000, expected * 2)) };
			exits.set(key, exit);
			const node = nodesRef.current.get(key);
			if (!node) continue;
			exit.animation = ctx.driver.animate(node, {}, exitState, merged, { reduce: false });
			exit.animation.finished.then(remove, () => undefined);
		}
	});

	useEffect(() => {
		const exits = exitsRef.current;
		return () => {
			for (const exit of exits.values()) {
				clearTimeout(exit.timer);
				exit.animation?.cancel();
			}
			exits.clear();
		};
	}, []);

	return (
		<>
			{shown.map((child) => (
				<Item key={child.key}>{child.element}</Item>
			))}
		</>
	);
}

/**
 * Identity wrapper used to give every `Presence` child a stable React fiber
 * keyed by the child's own `key`. Without this thin component the list
 * would re-key the underlying element on every remount cycle and lose
 * exit animation state mid-flight.
 * @param props - Single React element child.
 * @param props.children - The element to forward through unchanged.
 * @returns The child verbatim.
 */
function Item({ children }: { children: ReactElement }) {
	return children;
}
