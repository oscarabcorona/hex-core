/**
 * Hex dropdown menu behavior for a popover with data-hex-menu and
 * role="menu", opened by a button with popovertarget.
 *
 * The browser opens and closes the popover, closes it on Escape and on a
 * click outside. This adds the menu keyboard model: focus moves to the first
 * item on open, Up and Down move between items (wrapping), Home and End jump
 * to the ends, typing a letter moves to the next item starting with it,
 * moving the pointer moves focus with it, choosing an item closes the menu,
 * and the trigger's aria-expanded follows the open state. Down on the trigger
 * opens the menu. Focus returns to the trigger when the menu closes.
 *
 * Load it once per page with <script type="module" src="components/hex/dropdown-menu.js">.
 * Call init(root) again after inserting new markup; it skips what it has
 * already bound.
 */

const menus = new WeakSet();
const triggers = new WeakSet();

/**
 * Every button that opens a menu. Looked up when needed, so a trigger added
 * after its menu still counts.
 * @param {Element} menu - The menu popover
 * @returns {HTMLElement[]} Its triggers, in document order
 */
function triggersOf(menu) {
	return [...document.querySelectorAll("[popovertarget]")].filter((el) => el.getAttribute("popovertarget") === menu.id);
}

/**
 * Bind every menu and menu trigger under root.
 * @param {ParentNode} [root] - Where to look for new markup (defaults to the whole document)
 */
export function init(root = document) {
	for (const trigger of root.querySelectorAll("[popovertarget]")) {
		if (triggers.has(trigger)) continue;
		triggers.add(trigger);
		// The browser opens the popover on Enter and Space; a menu button also
		// opens on Down.
		trigger.addEventListener("keydown", (event) => {
			const menu = document.getElementById(trigger.getAttribute("popovertarget") ?? "");
			if (event.key !== "ArrowDown" || !menu?.hasAttribute("data-hex-menu") || menu.matches(":popover-open")) return;
			event.preventDefault();
			menu.showPopover();
		});
	}
	for (const menu of root.querySelectorAll("[data-hex-menu]")) {
		if (menus.has(menu)) continue;
		menus.add(menu);
		const items = () => [...menu.querySelectorAll('[role^="menuitem"]:not([disabled])')];
		let opener;

		menu.addEventListener("toggle", (event) => {
			const open = event.newState === "open";
			const all = triggersOf(menu);
			for (const trigger of all) trigger.setAttribute("aria-expanded", String(open));
			if (open) {
				opener = all.find((trigger) => trigger === document.activeElement) ?? all[0];
				items()[0]?.focus();
			} else if (menu.contains(document.activeElement) || document.activeElement === document.body) opener?.focus();
		});

		// Focus follows the pointer, so the keyboard and the pointer never
		// highlight two items at once.
		menu.addEventListener("pointermove", (event) => {
			const item = event.target instanceof Element ? event.target.closest('[role^="menuitem"]') : null;
			if (item && item !== document.activeElement && !item.hasAttribute("disabled")) item.focus();
		});

		menu.addEventListener("keydown", (event) => {
			const list = items();
			const current = list.indexOf(document.activeElement);
			const moves = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: list.length - 1 };
			if (event.key in moves) {
				event.preventDefault();
				list[(moves[event.key] + list.length) % list.length]?.focus();
				return;
			}
			if (event.key === "Tab") {
				menu.hidePopover();
				return;
			}
			if (event.key.length === 1 && /\S/.test(event.key)) {
				const letter = event.key.toLowerCase();
				const ordered = [...list.slice(current + 1), ...list.slice(0, current + 1)];
				ordered.find((item) => item.textContent?.trim().toLowerCase().startsWith(letter))?.focus();
			}
		});

		menu.addEventListener("click", (event) => {
			const item = event.target instanceof Element ? event.target.closest('[role^="menuitem"]') : null;
			if (item && !item.hasAttribute("disabled")) menu.hidePopover();
		});
	}
}

if (typeof document !== "undefined") {
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
	else init();
}
