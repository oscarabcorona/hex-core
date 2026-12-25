/**
 * Hex tabs behavior for markup with data-hex-tabs: role="tablist" buttons
 * with role="tab" and aria-controls pointing at role="tabpanel" elements.
 *
 * Click or arrow keys select a tab (automatic activation): Left and Right
 * move between tabs in visual order, Home and End jump to the first and last,
 * and only the selected tab is in the tab order. The selected panel is shown
 * and the others get the hidden attribute.
 *
 * Load it once per page with <script type="module" src="components/hex/tabs.js">.
 * Call init(root) again after inserting new markup; it skips what it has
 * already bound.
 */

const bound = new WeakSet();

/**
 * Select one tab and show its panel.
 * @param {HTMLElement[]} tabs - Every tab in the list, in order
 * @param {HTMLElement} selected - The tab to select
 * @param {boolean} focus - Whether to move focus to it
 */
function select(tabs, selected, focus) {
	for (const tab of tabs) {
		const isSelected = tab === selected;
		tab.setAttribute("aria-selected", String(isSelected));
		tab.tabIndex = isSelected ? 0 : -1;
		const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
		if (panel) panel.hidden = !isSelected;
	}
	if (focus) selected.focus();
}

/**
 * Bind every tab set under root.
 * @param {ParentNode} [root] - Where to look for new markup (defaults to the whole document)
 */
export function init(root = document) {
	for (const container of root.querySelectorAll("[data-hex-tabs]")) {
		if (bound.has(container)) continue;
		bound.add(container);
		const list = container.querySelector('[role="tablist"]');
		if (!list) continue;
		const tabs = [...list.querySelectorAll('[role="tab"]')];
		const enabled = () => tabs.filter((tab) => !tab.hasAttribute("disabled"));

		// The markup may say which tab is selected and nothing else; bring
		// tabindex and the panels in line with it.
		const initial = tabs.find((tab) => tab.getAttribute("aria-selected") === "true") ?? enabled()[0];
		if (initial) select(tabs, initial, false);

		list.addEventListener("click", (event) => {
			const tab = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
			if (tab && tabs.includes(tab) && !tab.hasAttribute("disabled")) select(tabs, tab, false);
		});
		list.addEventListener("keydown", (event) => {
			// Alt+Left is Back in most browsers; leave every shortcut alone.
			if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			const usable = enabled();
			const current = usable.indexOf(document.activeElement);
			if (current === -1) return;
			const vertical = list.getAttribute("aria-orientation") === "vertical";
			const rtl = globalThis.getComputedStyle(list).direction === "rtl";
			const [forward, back] = vertical ? ["ArrowDown", "ArrowUp"] : rtl ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
			const next = { [forward]: current + 1, [back]: current - 1, Home: 0, End: usable.length - 1 }[event.key];
			if (next === undefined) return;
			event.preventDefault();
			select(tabs, usable[(next + usable.length) % usable.length], true);
		});
	}
}

if (typeof document !== "undefined") {
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
	else init();
}
