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
 */
function press(key: string): void {
	document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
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
