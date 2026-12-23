import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountMarkup } from "../../test/load.js";
import { installPopoverShim } from "../../test/popover-shim.js";
import { init as initDialog } from "../dialog/dialog.js";
import { init } from "./tooltip.js";

installPopoverShim();

/**
 * Mount the example and bind it.
 * @returns The trigger and the tooltip
 */
function setup(): { trigger: HTMLElement; tip: HTMLElement } {
	mountMarkup("tooltip");
	init();
	const trigger = document.querySelector<HTMLElement>("[data-hex-tooltip]");
	const tip = document.querySelector<HTMLElement>("[role=tooltip]");
	if (!trigger || !tip) throw new Error("tooltip example is missing its trigger or tooltip");
	return { trigger, tip };
}

describe("tooltip.js", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("shows on hover only after the delay, and hides on leave", () => {
		const { trigger, tip } = setup();
		trigger.dispatchEvent(new PointerEvent("pointerenter"));
		vi.advanceTimersByTime(600);
		expect(tip.matches(":popover-open")).toBe(false);
		vi.advanceTimersByTime(100);
		expect(tip.matches(":popover-open")).toBe(true);
		trigger.dispatchEvent(new PointerEvent("pointerleave"));
		vi.advanceTimersByTime(150);
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it("stays while the pointer is on the tooltip itself", () => {
		const { trigger, tip } = setup();
		trigger.focus();
		trigger.dispatchEvent(new PointerEvent("pointerleave"));
		tip.dispatchEvent(new PointerEvent("pointerenter"));
		vi.advanceTimersByTime(1000);
		expect(tip.matches(":popover-open")).toBe(true);
		tip.dispatchEvent(new PointerEvent("pointerleave"));
		vi.advanceTimersByTime(150);
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it("hides on Escape when shown by hover, wherever focus is", () => {
		const { trigger, tip } = setup();
		trigger.dispatchEvent(new PointerEvent("pointerenter"));
		vi.advanceTimersByTime(700);
		document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it("hides when the trigger is pressed and the press's focus does not show it again", () => {
		const { trigger, tip } = setup();
		trigger.dispatchEvent(new PointerEvent("pointerdown"));
		trigger.focus();
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it.each(["tooltip first", "dialog first"])("works on a button that also opens a dialog (%s)", (order) => {
		const { trigger, tip } = setup();
		const button = trigger.cloneNode(true);
		if (!(button instanceof HTMLElement)) throw new Error("clone is not an element");
		button.setAttribute("data-hex-open", "both");
		const dialog = document.createElement("dialog");
		dialog.id = "both";
		trigger.replaceWith(button, dialog);
		for (const bind of order === "tooltip first" ? [init, initDialog] : [initDialog, init]) bind();
		button.focus();
		expect(tip.matches(":popover-open")).toBe(true);
		button.click();
		expect(dialog.open).toBe(true);
	});

	it("does not show when the pointer leaves before the delay", () => {
		const { trigger, tip } = setup();
		trigger.dispatchEvent(new PointerEvent("pointerenter"));
		trigger.dispatchEvent(new PointerEvent("pointerleave"));
		vi.advanceTimersByTime(1000);
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it("shows at once on focus and hides on Escape", () => {
		const { trigger, tip } = setup();
		trigger.dispatchEvent(new FocusEvent("focus"));
		expect(tip.matches(":popover-open")).toBe(true);
		trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		expect(tip.matches(":popover-open")).toBe(false);
	});

	it("is the trigger's description for screen readers", () => {
		const { trigger, tip } = setup();
		expect(trigger.getAttribute("aria-describedby")).toBe(tip.id);
	});
});
