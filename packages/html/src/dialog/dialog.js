/**
 * Hex dialog behavior: open a <dialog> as a modal from any element with
 * data-hex-open="<dialog id>", close it from any element with data-hex-close
 * inside it, and close it on a click on the backdrop.
 *
 * The browser does the rest: showModal() traps focus, makes the page behind
 * inert, closes on Escape and returns focus to the trigger on close.
 *
 * Load it once per page with <script type="module" src="components/hex/dialog.js">.
 * Call init(root) again after inserting new markup; it skips what it has
 * already bound.
 */

// One set per behavior, so an element can carry several: a button can close
// one dialog and open the next, or have a tooltip as well.
const openers = new WeakSet();
const closers = new WeakSet();
const dialogs = new WeakSet();

/**
 * Bind every dialog trigger, close button and dialog under root.
 * @param {ParentNode} [root] - Where to look for new markup (defaults to the whole document)
 */
export function init(root = document) {
	// Close buttons first: on a button that does both, the old dialog has to
	// be closed before the next one opens.
	for (const closer of root.querySelectorAll("[data-hex-close]")) {
		if (closers.has(closer)) continue;
		closers.add(closer);
		closer.addEventListener("click", () => closer.closest("dialog")?.close());
	}
	for (const trigger of root.querySelectorAll("[data-hex-open]")) {
		if (openers.has(trigger)) continue;
		openers.add(trigger);
		trigger.addEventListener("click", () => {
			const dialog = document.getElementById(trigger.getAttribute("data-hex-open") ?? "");
			if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
			dialog.showModal();
			// Browsers return focus on close, but not every engine does it for
			// every way of closing; do it here so it holds everywhere.
			dialog.addEventListener(
				"close",
				() => {
					if (document.activeElement === document.body || dialog.contains(document.activeElement)) trigger.focus();
				},
				{ once: true },
			);
		});
	}
	for (const dialog of root.querySelectorAll("dialog[data-hex-dialog]")) {
		if (dialogs.has(dialog)) continue;
		dialogs.add(dialog);
		// The backdrop is part of the <dialog> for hit testing, so a click on it
		// targets the dialog itself, and so does a click on the dialog's own
		// padding. Only a click outside the box is a click on the backdrop.
		const isOnBackdrop = (event) => {
			if (event.target !== dialog) return false;
			const box = dialog.getBoundingClientRect();
			return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
		};
		// Dragging from inside to outside, as when selecting text, also ends in
		// a click on the dialog, so the press has to start on the backdrop too.
		let pressedBackdrop = false;
		dialog.addEventListener("pointerdown", (event) => {
			pressedBackdrop = isOnBackdrop(event);
		});
		dialog.addEventListener("click", (event) => {
			if (pressedBackdrop && isOnBackdrop(event)) dialog.close();
		});
	}
}

if (typeof document !== "undefined") {
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
	else init();
}
