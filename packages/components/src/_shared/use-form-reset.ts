"use client";

import * as React from "react";

/**
 * Run a callback when the form that owns an element is reset.
 *
 * It listens on the root node, not on the form, so a handler that cancels the
 * reset (`onReset={(event) => event.preventDefault()}`) has already run. The
 * browser restores native inputs right after the callback.
 * @param ref - An element in the form. Point it at a form control when the
 *   component accepts the `form` attribute, since only a control knows its owner.
 * @param onReset - Set the inner state back to its default. Don't report a
 *   change, and leave a controlled value alone.
 * @example
 * ```tsx
 * useFormReset(inputRef, () => setInnerValue(defaultValue));
 * ```
 */
export function useFormReset(ref: React.RefObject<HTMLElement | null>, onReset: () => void): void {
	const latest = React.useRef(onReset);
	React.useEffect(() => {
		latest.current = onReset;
	});

	React.useEffect(() => {
		const root = ref.current?.getRootNode();
		if (!root) return;
		const handleReset = (event: Event) => {
			if (event.defaultPrevented || !ref.current) return;
			if (event.target === ownerForm(ref.current)) latest.current();
		};
		root.addEventListener("reset", handleReset);
		return () => root.removeEventListener("reset", handleReset);
	}, [ref]);
}

/**
 * The form an element belongs to.
 * @param element - A form control, or any element inside a form
 * @returns The owning form, or null
 */
function ownerForm(element: HTMLElement): HTMLFormElement | null {
	const isControl =
		element instanceof HTMLInputElement ||
		element instanceof HTMLButtonElement ||
		element instanceof HTMLSelectElement ||
		element instanceof HTMLTextAreaElement;
	return isControl ? element.form : element.closest("form");
}
