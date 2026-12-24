import { describe, expect, it } from "vitest";
import { mountMarkup } from "../../test/load.js";
import { init } from "./tabs.js";

/**
 * Mount the example and bind it.
 * @returns The tabs and panels
 */
function setup(): { tabs: HTMLElement[]; panels: HTMLElement[] } {
	mountMarkup("tabs");
	init();
	return {
		tabs: [...document.querySelectorAll<HTMLElement>('[role="tab"]')],
		panels: [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')],
	};
}

/**
 * Press a key on the focused element.
 * @param key - The key name
 * @param init - Modifier keys
 * @returns False when the page handled the key itself
 */
function press(key: string, init: KeyboardEventInit = {}): boolean {
	const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
	return document.activeElement?.dispatchEvent(event) ?? true;
}

describe("tabs.js", () => {
	it("selects a tab on click and shows only its panel", () => {
		const { tabs, panels } = setup();
		tabs[1].click();
		expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(["false", "true"]);
		expect(panels.map((p) => p.hidden)).toEqual([true, false]);
	});

	it("moves focus and selection with the arrow keys, wrapping, and Home and End", () => {
		const { tabs } = setup();
		tabs[0].focus();
		press("ArrowRight");
		expect(document.activeElement).toBe(tabs[1]);
		expect(tabs[1].getAttribute("aria-selected")).toBe("true");
		press("ArrowRight");
		expect(document.activeElement).toBe(tabs[0]);
		press("End");
		expect(document.activeElement).toBe(tabs[1]);
		press("Home");
		expect(document.activeElement).toBe(tabs[0]);
	});

	it("leaves shortcuts such as Alt+Left to the browser", () => {
		const { tabs } = setup();
		tabs[0].focus();
		for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
			expect(press("ArrowRight", { [modifier]: true })).toBe(true);
			expect(document.activeElement).toBe(tabs[0]);
		}
	});

	it("follows the visual order in a right-to-left list", () => {
		const { tabs } = setup();
		// A third tab, because with two every arrow leads to the other one.
		const third = document.createElement("button");
		third.setAttribute("role", "tab");
		tabs[1].after(third);
		const list = tabs[0].parentElement;
		const container = list?.closest("[data-hex-tabs]");
		if (!list || !container) throw new Error("tabs example has no list");
		list.style.direction = "rtl";
		// Bind a fresh copy, with all three tabs.
		const copy = container.cloneNode(true);
		container.replaceWith(copy);
		init();
		const [first, second] = document.querySelectorAll<HTMLElement>('[role="tab"]');
		first.focus();
		press("ArrowLeft");
		expect(document.activeElement).toBe(second);
		press("ArrowRight");
		expect(document.activeElement).toBe(first);
	});

	it("brings tabindex and panels in line with aria-selected on load", () => {
		mountMarkup("tabs");
		const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
		tabs[0].setAttribute("aria-selected", "false");
		tabs[1].setAttribute("aria-selected", "true");
		init();
		expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0]);
		expect([...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')].map((p) => p.hidden)).toEqual([true, false]);
	});

	it("keeps only the selected tab in the tab order", () => {
		const { tabs } = setup();
		tabs[1].click();
		expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0]);
	});
});
