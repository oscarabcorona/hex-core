/*
 * The browser's own <dialog> and popover, which jsdom lacks. Written from the
 * HTML standard, as far as the shipped HTML items use them: they are part of
 * the browser, which the proofs assume to be right.
 */

const OPEN = "data-test-popover-open";

/** What had focus before something opened, to give it back. */
const cameFrom = new WeakMap<Element, Element | null>();

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']";

/**
 * Focus an element if it can take it.
 * @param element - The element
 */
function focus(element: Element | null | undefined): void {
	if (element instanceof HTMLElement && element.isConnected) element.focus();
}

/**
 * Show or hide a popover, and say so as a browser does.
 * @param popover - The popover
 * @param open - What to do
 * @param giveBack - Whether hiding it returns focus
 */
function setPopover(popover: HTMLElement, open: boolean, giveBack = true): void {
	if (popover.hasAttribute(OPEN) === open) return;
	if (open) cameFrom.set(popover, document.activeElement);
	const hadFocus = popover.contains(document.activeElement);
	popover.toggleAttribute(OPEN, open);
	popover.style.display = open ? "" : "none";
	if (!open && hadFocus) {
		if (giveBack && cameFrom.get(popover) !== document.body) focus(cameFrom.get(popover));
		else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
	}
	popover.dispatchEvent(Object.assign(new Event("toggle"), { oldState: open ? "closed" : "open", newState: open ? "open" : "closed" }));
}

/** The popovers that close on Escape and on a click outside. */
const autoPopovers = () => [...document.querySelectorAll<HTMLElement>(`[${OPEN}]`)].filter((popover) => popover.getAttribute("popover") !== "manual");

/** The dialog that covers the page, if one does. */
const modal = () => [...document.querySelectorAll<HTMLDialogElement>("dialog[data-test-modal]")].at(-1);

/**
 * Close a dialog, and give focus back.
 * @param dialog - The dialog
 */
function closeDialog(dialog: HTMLDialogElement): void {
	if (!dialog.open) return;
	dialog.open = false;
	dialog.removeAttribute("data-test-modal");
	for (const element of document.querySelectorAll("[data-test-inert]")) {
		element.removeAttribute("data-test-inert");
		element.removeAttribute("inert");
	}
	focus(cameFrom.get(dialog));
	dialog.dispatchEvent(new Event("close"));
}

/** Hide every popover that starts hidden, as the browser's stylesheet does. */
export function hidePopovers(): void {
	for (const popover of document.querySelectorAll<HTMLElement>("[popover]")) popover.style.display = "none";
}

/** Install both on the page. Call once. */
export function installTopLayer(): void {
	Object.assign(HTMLElement.prototype, {
		showPopover(this: HTMLElement) {
			setPopover(this, true);
		},
		hidePopover(this: HTMLElement) {
			setPopover(this, false);
		},
	});
	Object.assign(HTMLDialogElement.prototype, {
		showModal(this: HTMLDialogElement) {
			cameFrom.set(this, document.activeElement);
			this.open = true;
			this.setAttribute("data-test-modal", "");
			const around = [...document.querySelectorAll("*")].filter((node) => node.contains(this) && document.body.contains(node) && node !== document.body);
			for (const node of around) {
				if (!node.parentElement) continue;
				for (const sibling of node.parentElement.children) {
					if (sibling === node || sibling.hasAttribute("inert")) continue;
					sibling.setAttribute("inert", "");
					sibling.setAttribute("data-test-inert", "");
				}
			}
			focus(this.querySelector("[autofocus]") ?? this.querySelector(FOCUSABLE));
		},
		close(this: HTMLDialogElement) {
			closeDialog(this);
		},
	});
	const { matches } = Element.prototype;
	Object.defineProperty(Element.prototype, "matches", {
		configurable: true,
		value(this: Element, selector: string): boolean {
			return selector === ":popover-open" ? this.hasAttribute(OPEN) : matches.call(this, selector);
		},
	});
	document.addEventListener("pointerdown", ({ target }) => {
		for (const popover of autoPopovers()) {
			const invoker = target instanceof Element && target.closest(`[popovertarget="${popover.id}"]`);
			if (target instanceof Node && !popover.contains(target) && !invoker) setPopover(popover, false, false);
		}
	});
	document.addEventListener("click", ({ target }) => {
		const invoker = target instanceof Element ? target.closest("[popovertarget]") : null;
		const popover = document.getElementById(invoker?.getAttribute("popovertarget") ?? "");
		const wanted = invoker?.getAttribute("popovertargetaction") ?? "toggle";
		if (popover && !invoker?.matches(":disabled")) setPopover(popover, wanted === "toggle" ? !popover.hasAttribute(OPEN) : wanted === "show");
	});
	document.addEventListener("keydown", (event) => {
		const dialog = modal();
		if (event.key === "Escape" && !event.defaultPrevented) {
			const popover = autoPopovers().at(-1);
			if (popover) setPopover(popover, false);
			else if (dialog) closeDialog(dialog);
		}
		if (event.key === "Tab" && dialog && !event.defaultPrevented) {
			const stops = [...dialog.querySelectorAll(FOCUSABLE)];
			const at = stops.findIndex((stop) => stop === document.activeElement);
			event.preventDefault();
			focus(stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]);
		}
	});
}
