/**
 * Whether a key press belongs to an input method. Safari ends the composition
 * just before the key that confirmed it, and only key code 229 still tells.
 * @param event - The native key event.
 * @returns True while the key must be left alone.
 * @internal
 */
export function isImeKey(event: KeyboardEvent): boolean {
	return event.isComposing || event.keyCode === 229;
}
