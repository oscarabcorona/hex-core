/**
 * Text of the `<label>` elements of a control. A popup is another element, so a
 * label tied to its trigger with `htmlFor` does not name it.
 * @param control - The labelled control
 * @returns The text, without the text of the control itself when a label wraps
 *   it; undefined without a label
 * @internal
 */
export function readFieldLabel(control: HTMLButtonElement | null | undefined): string | undefined {
	const own = control?.textContent ?? "";
	const texts = Array.from(control?.labels ?? [], (label) => {
		const text = label.textContent ?? "";
		return (label.contains(control ?? null) ? text.replace(own, "") : text).trim();
	});
	return texts.join(" ").trim() || undefined;
}
