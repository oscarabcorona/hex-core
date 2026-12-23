import { describe, expect, it } from "vitest";
import { mountMarkup } from "../../test/load.js";
import { installPopoverShim } from "../../test/popover-shim.js";
import { init } from "./dropdown-menu.js";

installPopoverShim();

/**
 * Mount the example and open its menu from the trigger.
 * @returns The trigger, the menu and its enabled items
 */
function openMenu(): { trigger: HTMLElement; menu: HTMLElement; items: HTMLElement[] } {
	mountMarkup("dropdown-menu");
	init();
	const trigger = document.querySelector<HTMLElement>("[popovertarget]");
	const menu = document.querySelector<HTMLElement>("[role=menu]");
	if (!trigger || !menu) throw new Error("menu example is missing its trigger or menu");
	trigger.focus();
	trigger.click();
	return { trigger, menu, items: [...menu.querySelectorAll<HTMLElement>("[role=menuitem]:not([disabled])")] };
}

/**
 * Press a key on the focused element.
 * @param key - The key name
 */
function press(key: string): void {
	document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}

describe("dropdown-menu.js", () => {
	it("focuses the first item and sets aria-expanded on open", () => {
		const { trigger, items } = openMenu();
		expect(document.activeElement).toBe(items[0]);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
	});

	it("moves with Up and Down, wrapping, and skips disabled items", () => {
		const { items } = openMenu();
		press("ArrowUp");
		expect(document.activeElement).toBe(items.at(-1));
		press("ArrowDown");
		expect(document.activeElement).toBe(items[0]);
		press("End");
		expect(document.activeElement?.textContent?.trim()).toBe("Log out");
	});

	it("jumps to the next item starting with a typed letter", () => {
		openMenu();
		press("s");
		expect(document.activeElement?.textContent?.trim()).toMatch(/^Settings/);
	});

	it("opens on Down from the trigger", () => {
		mountMarkup("dropdown-menu");
		init();
		document.querySelector<HTMLElement>("[popovertarget]")?.focus();
		press("ArrowDown");
		expect(document.activeElement?.textContent?.trim()).toMatch(/^Profile/);
	});

	it("moves focus with the pointer, so only one item is highlighted", () => {
		const { items } = openMenu();
		items[2].dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
		expect(document.activeElement).toBe(items[2]);
	});

	it("finds a trigger added after its menu was bound", () => {
		const { menu } = openMenu();
		menu.hidePopover();
		const late = document.createElement("button");
		late.setAttribute("popovertarget", menu.id);
		document.body.append(late);
		init();
		late.focus();
		late.click();
		expect(late.getAttribute("aria-expanded")).toBe("true");
		menu.hidePopover();
		expect(document.activeElement).toBe(late);
	});

	it("closes on choosing an item and returns focus to the trigger", () => {
		const { trigger, menu, items } = openMenu();
		items[1].click();
		expect(menu.matches(":popover-open")).toBe(false);
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(trigger);
	});
});
