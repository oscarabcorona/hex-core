import { setTimeout as delay } from "node:timers/promises";
import type { ElementHandle, Locator, Page } from "playwright";

/** Everything in a demo that opens something: popups, comboboxes, disclosures. */
const TRIGGERS = "[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded=false], [role=combobox]";
const POPUPS = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [role=tree], [role=grid]";
const CLICK_TIMEOUT_MS = 3_000;
/** Time for a popup to mount and take focus. Animations are off by then. */
const SETTLE_MS = 300;

/** What {@link scanOpenStates} found in one demo. */
export interface OpenStates<T> {
	/** One entry per trigger that opened, with the scan's result. */
	opened: Array<{ trigger: string; result: T }>;
	/** Visible, enabled triggers that did not open. */
	unopened: string[];
}

/**
 * Whether a trigger's popup is showing. A trigger without `aria-expanded`
 * counts as open once any popup is visible.
 * @param page - The page under test
 * @param trigger - The trigger that was used
 * @returns True when open
 */
async function isOpen(page: Page, trigger: ElementHandle): Promise<boolean> {
	const expanded = await trigger.getAttribute("aria-expanded");
	if (expanded !== null) return expanded === "true";
	return page.locator(POPUPS).filter({ visible: true }).first().isVisible();
}

/**
 * Open every popup in a demo, one at a time, and scan each while it is open.
 * @param page - The page under test
 * @param root - The demo to look for triggers in
 * @param scan - Runs with the popup's selector, or `null` when the trigger
 *   does not name it with `aria-controls`
 * @returns The scan results and the triggers that did not open
 */
export async function scanOpenStates<T>(
	page: Page,
	root: Locator,
	scan: (popup: string | null) => Promise<T>,
): Promise<OpenStates<T>> {
	const states: OpenStates<T> = { opened: [], unopened: [] };
	// Handles, not `nth()`: opening one trigger changes what the selector matches.
	for (const trigger of await root.locator(TRIGGERS).elementHandles()) {
		if (!(await trigger.isVisible()) || (await trigger.isDisabled())) continue;
		const name = await trigger.evaluate((el) =>
			((el instanceof Element && el.getAttribute("aria-label")) || el.textContent || el.nodeName).trim().slice(0, 60),
		);
		// A click that times out leaves the popup closed, which is what gets reported.
		await trigger.click({ timeout: CLICK_TIMEOUT_MS }).catch(() => {});
		await delay(SETTLE_MS);
		if (!(await isOpen(page, trigger)) && (await trigger.getAttribute("role")) === "combobox") {
			await trigger.press("ArrowDown");
			await delay(SETTLE_MS);
		}
		if (!(await isOpen(page, trigger))) {
			states.unopened.push(name);
			continue;
		}

		const id = await trigger.getAttribute("aria-controls");
		const popup = id ? `[id="${id}"]` : null;
		const found = popup !== null && (await page.locator(popup).count()) > 0;
		states.opened.push({ trigger: name, result: await scan(found ? popup : null) });

		await page.keyboard.press("Escape");
		await delay(SETTLE_MS);
		// Disclosures ignore Escape and close on a second click.
		if (await isOpen(page, trigger)) await trigger.click({ timeout: CLICK_TIMEOUT_MS }).catch(() => {});
	}
	return states;
}
