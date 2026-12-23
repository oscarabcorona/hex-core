/**
 * A minimal popover API for happy-dom, which has none: enough for the
 * behavior scripts' tests (show, hide, toggle events, `:popover-open`, and
 * `popovertarget` invokers). Real browsers are covered by `smoke-html.sh`.
 */

const OPEN = "data-test-popover-open";

/**
 * Show or hide a popover and fire the `toggle` event a browser would.
 * @param el - The popover element
 * @param open - The state to move to
 */
function setOpen(el: HTMLElement, open: boolean): void {
	if (el.hasAttribute(OPEN) === open) return;
	el.toggleAttribute(OPEN, open);
	const event = new Event("toggle");
	Object.assign(event, { oldState: open ? "closed" : "open", newState: open ? "open" : "closed" });
	el.dispatchEvent(event);
}

/** Install the shim on the current window. */
export function installPopoverShim(): void {
	const proto = HTMLElement.prototype;
	if ("showPopover" in proto) return;
	Object.assign(proto, {
		showPopover(this: HTMLElement) {
			setOpen(this, true);
		},
		hidePopover(this: HTMLElement) {
			setOpen(this, false);
		},
		togglePopover(this: HTMLElement) {
			setOpen(this, !this.hasAttribute(OPEN));
		},
	});
	const matches = Element.prototype.matches;
	// defineProperty rather than assignment: `matches` is overloaded with
	// type predicates, which a plain function cannot be assigned to.
	Object.defineProperty(Element.prototype, "matches", {
		configurable: true,
		value(this: Element, selector: string): boolean {
			return selector === ":popover-open" ? this.hasAttribute(OPEN) : matches.call(this, selector);
		},
	});
	document.addEventListener("click", (event) => {
		const invoker = event.target instanceof Element ? event.target.closest("[popovertarget]") : null;
		const target = invoker ? document.getElementById(invoker.getAttribute("popovertarget") ?? "") : null;
		if (target) setOpen(target, !target.hasAttribute(OPEN));
	});
}
