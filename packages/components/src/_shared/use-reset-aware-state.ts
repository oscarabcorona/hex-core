"use client";

import * as React from "react";

/**
 * State for a Radix form control that respects a cancelled form reset.
 *
 * Radix goes back to its first value on every reset event, even one that a
 * handler cancels with `preventDefault()`. This holds that change until the
 * other handlers have run, and drops it if the reset was cancelled.
 * @param controlled - Value from the parent, or undefined when it does not control it
 * @param initial - Starting value when uncontrolled
 * @param onChange - Called with every new value, controlled or not
 * @returns The current value, and the change handler to give Radix
 * @example
 * const [checked, setChecked] = useResetAwareState(checkedProp, defaultChecked, onCheckedChange);
 */
export function useResetAwareState<T>(
	controlled: T | undefined,
	initial: T,
	onChange?: (value: T) => void,
) {
	const [inner, setInner] = React.useState(initial);
	const set = (next: T) => {
		const apply = () => {
			// A parent that clears its value gets the initial one, not the last pick.
			if (controlled === undefined) setInner(next);
			onChange?.(next);
		};
		// Radix does not pass the event on, but it calls this while it runs.
		const reset = window.event;
		if (reset?.type !== "reset" || !(reset.target instanceof Node)) {
			apply();
			return;
		}
		const root = reset.target.getRootNode();
		const settle = () => {
			root.removeEventListener("reset", onRoot);
			clearTimeout(timer);
			if (!reset.defaultPrevented) apply();
		};
		// The root node comes after the form and React's own handlers.
		const onRoot = (event: Event) => {
			if (event === reset) settle();
		};
		root.addEventListener("reset", onRoot);
		// A handler that stops the event keeps it from the root node.
		const timer = setTimeout(settle);
	};
	return [controlled === undefined ? inner : controlled, set] as const;
}
