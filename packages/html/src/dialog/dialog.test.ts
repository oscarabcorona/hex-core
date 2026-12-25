import { describe, expect, it, vi } from "vitest";
import { mountMarkup } from "../../test/load.js";
import { init } from "./dialog.js";

/**
 * Open the example dialog from its trigger.
 * @returns The trigger and the dialog
 */
function open(): { trigger: HTMLButtonElement; dialog: HTMLDialogElement } {
	mountMarkup("dialog");
	init();
	const trigger = document.querySelector<HTMLButtonElement>("[data-hex-open]");
	const dialog = document.querySelector<HTMLDialogElement>("dialog");
	if (!trigger || !dialog) throw new Error("dialog example is missing its trigger or dialog");
	trigger.focus();
	trigger.click();
	return { trigger, dialog };
}

/**
 * Press the pointer down on an element.
 * @param el - The element under the pointer
 * @param at - Both viewport coordinates
 */
function press(el: Element, at: number): void {
	el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: at, clientY: at }));
}

/**
 * Click an element at a point.
 * @param el - The element that receives the click
 * @param at - Both viewport coordinates
 */
function click(el: Element, at: number): void {
	el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: at, clientY: at }));
}

describe("dialog.js", () => {
	it("opens the dialog as a modal from data-hex-open", () => {
		const { dialog } = open();
		expect(dialog.open).toBe(true);
	});

	it("closes from data-hex-close and returns focus to the trigger", () => {
		const { trigger, dialog } = open();
		dialog.querySelector<HTMLButtonElement>("[data-hex-close]")?.click();
		expect(dialog.open).toBe(false);
		expect(document.activeElement).toBe(trigger);
	});

	it("closes on a click outside the box, not on one inside it", () => {
		const { dialog } = open();
		dialog.getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
		press(dialog, 200);
		click(dialog, 200);
		expect(dialog.open).toBe(true);
		press(dialog, 20);
		click(dialog, 20);
		expect(dialog.open).toBe(false);
	});

	it("stays open when a drag that started inside ends outside, as when selecting text", () => {
		const { dialog } = open();
		dialog.getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
		const input = dialog.querySelector("input");
		if (!input) throw new Error("dialog example has no input");
		press(input, 200);
		// Press and release on different elements: the click goes to the dialog.
		click(dialog, 20);
		expect(dialog.open).toBe(true);
	});

	it("binds a trigger once when init runs again", () => {
		mountMarkup("dialog");
		const trigger = document.querySelector("[data-hex-open]");
		if (!trigger) throw new Error("dialog example has no trigger");
		const listen = vi.spyOn(trigger, "addEventListener");
		init();
		init();
		expect(listen).toHaveBeenCalledTimes(1);
	});

	it("closes one dialog and opens the next from a button that does both", () => {
		document.body.innerHTML = `
			<dialog id="a" data-hex-dialog><button data-hex-close data-hex-open="b">Next</button></dialog>
			<dialog id="b" data-hex-dialog></dialog>`;
		init();
		const [a, b] = document.querySelectorAll("dialog");
		a.showModal();
		a.querySelector("button")?.click();
		expect([a.open, b.open]).toEqual([false, true]);
	});
});
