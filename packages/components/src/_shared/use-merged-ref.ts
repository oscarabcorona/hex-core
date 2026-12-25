import * as React from "react";

/**
 * Any ref a component can receive. Written out instead of `React.Ref` because
 * the React 18 types make `current` read-only and still allow string refs.
 */
export type PossibleRef<T> =
	| ((node: T | null) => unknown)
	| { readonly current: T | null }
	| string
	| null
	| undefined;

/**
 * Whether a ref is an object whose `current` can be set.
 * @param ref - The ref to check
 * @returns True for ref objects
 */
function isRefObject<T>(ref: PossibleRef<T>): ref is { current: T | null } {
	return typeof ref === "object" && ref !== null;
}

/**
 * Attach a component's own ref and the caller's ref to the same element.
 *
 * Works on React 18 and 19: it returns nothing from the callback, because
 * React 18 warns when a callback ref returns a function. A cleanup returned by
 * the caller's own callback ref still runs when the element goes away.
 * @param own - The component's ref
 * @param forwarded - The ref the caller passed, if any
 * @returns A callback ref to put on the element
 * @example
 * const rootRef = React.useRef<HTMLDivElement>(null);
 * const setRoot = useMergedRef(rootRef, ref);
 * return <div ref={setRoot} />;
 */
export function useMergedRef<T>(
	own: PossibleRef<T>,
	forwarded: PossibleRef<T>,
): (node: T | null) => void {
	const cleanups = React.useRef<Map<PossibleRef<T>, () => void>>(new Map());
	return React.useCallback(
		(node: T | null) => {
			for (const ref of [own, forwarded]) {
				if (isRefObject(ref)) {
					ref.current = node;
				} else if (typeof ref === "function") {
					const cleanup = cleanups.current.get(ref);
					cleanups.current.delete(ref);
					if (node === null && cleanup) {
						cleanup();
						continue;
					}
					const result = ref(node);
					if (node !== null && typeof result === "function") {
						cleanups.current.set(ref, () => {
							result();
						});
					}
				}
			}
		},
		[own, forwarded],
	);
}
