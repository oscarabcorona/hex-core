/**
 * Hex tooltip behavior: an element with data-hex-tooltip="<id>" shows the
 * popover="manual" element with that id.
 *
 * Hover shows it after a delay (700 ms, or data-hex-delay on the trigger)
 * so a pointer passing over does not flash it; keyboard focus shows it at
 * once. It stays while the pointer is on the trigger or on the tooltip
 * itself; leaving both, blurring, pressing the trigger or Escape hides it. The trigger should
 * also carry aria-describedby pointing at the tooltip, so screen readers
 * read the text without it being shown.
 *
 * Load it once per page with <script type="module" src="components/hex/tooltip.js">.
 * Call init(root) again after inserting new markup; it skips what it has
 * already bound.
 */

const DEFAULT_DELAY_MS = 700;

/** Long enough to move the pointer across the gap onto the tooltip. */
const LEAVE_DELAY_MS = 150;

const bound = new WeakSet();
const escapeBound = new WeakSet();

/**
 * Hide every open tooltip on Escape, wherever focus is: a tooltip shown by
 * hover has no focused trigger to listen on.
 * @param {Document} doc - The document to listen on
 */
function bindEscape(doc) {
	if (escapeBound.has(doc)) return;
	escapeBound.add(doc);
	doc.addEventListener("keydown", (event) => {
		if (event.key !== "Escape") return;
		for (const trigger of doc.querySelectorAll("[data-hex-tooltip]")) {
			const tip = doc.getElementById(trigger.getAttribute("data-hex-tooltip") ?? "");
			if (tip?.matches(":popover-open")) tip.hidePopover();
		}
	});
}

/**
 * Bind every tooltip trigger under root.
 * @param {ParentNode} [root] - Where to look for new markup (defaults to the whole document)
 */
export function init(root = document) {
	bindEscape(document);
	for (const trigger of root.querySelectorAll("[data-hex-tooltip]")) {
		if (bound.has(trigger)) continue;
		const tip = document.getElementById(trigger.getAttribute("data-hex-tooltip") ?? "");
		if (!tip) continue;
		bound.add(trigger);
		const delay = Number(trigger.getAttribute("data-hex-delay") ?? DEFAULT_DELAY_MS);
		let timer;
		let pressed = false;

		const show = () => {
			clearTimeout(timer);
			if (!tip.matches(":popover-open")) tip.showPopover();
		};
		const hide = () => {
			clearTimeout(timer);
			if (tip.matches(":popover-open")) tip.hidePopover();
		};
		const hideSoon = () => {
			clearTimeout(timer);
			timer = setTimeout(hide, LEAVE_DELAY_MS);
		};

		trigger.addEventListener("pointerenter", () => {
			clearTimeout(timer);
			timer = setTimeout(show, delay);
		});
		trigger.addEventListener("pointerleave", hideSoon);
		tip.addEventListener("pointerenter", () => clearTimeout(timer));
		tip.addEventListener("pointerleave", hideSoon);
		// Pressing the trigger is using it, so the hint goes away, and the
		// focus the press causes does not bring it back.
		trigger.addEventListener("pointerdown", () => {
			pressed = true;
			hide();
		});
		trigger.addEventListener("click", () => {
			pressed = false;
		});
		trigger.addEventListener("focus", () => {
			if (!pressed) show();
		});
		trigger.addEventListener("blur", () => {
			pressed = false;
			hide();
		});
	}
}

if (typeof document !== "undefined") {
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
	else init();
}
