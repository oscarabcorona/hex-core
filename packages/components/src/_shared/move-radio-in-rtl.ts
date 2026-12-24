import type * as React from "react";

/**
 * Move through native radios with the left and right keys in right-to-left
 * text, where the next radio is on the left. Chromium swaps the keys by itself
 * and WebKit does not. Left-to-right text and other keys stay with the browser.
 * @param event - Key press inside the element that holds the radios
 */
export function moveRadioInRtl(event: React.KeyboardEvent<HTMLElement>): void {
	if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
	if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
	const current = event.target;
	if (!(current instanceof HTMLInputElement) || current.type !== "radio") return;
	if (getComputedStyle(current).direction !== "rtl") return;
	event.preventDefault();
	const radios = [
		...event.currentTarget.querySelectorAll<HTMLInputElement>('input[type="radio"]:enabled'),
	];
	const next = radios.at((radios.indexOf(current) + (event.key === "ArrowLeft" ? 1 : -1)) % radios.length);
	if (!next || next === current) return;
	next.focus();
	next.click();
}
