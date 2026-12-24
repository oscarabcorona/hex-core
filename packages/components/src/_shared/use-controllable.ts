import * as React from "react";

/**
 * State that is either owned by the component or driven by its parent.
 * @param controlled - Value from the parent, or undefined when it does not control it.
 * @param initial - Starting value when uncontrolled.
 * @param onChange - Called with every requested value, controlled or not.
 * @returns The current value and a setter.
 * @example
 * const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
 */
export function useControllable<T>(controlled: T | undefined, initial: T, onChange?: (value: T) => void) {
	const [own, setOwn] = React.useState(initial);
	const set = (value: T) => {
		if (controlled === undefined) setOwn(value);
		onChange?.(value);
	};
	return [controlled ?? own, set] as const;
}
