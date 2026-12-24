"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link FocusTrap}. */
export interface FocusTrapProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Whether focus is held inside. Turning it off releases and returns focus. */
	active?: boolean;
	/**
	 * Element to focus when the trap starts. Without it, an `autoFocus` child
	 * keeps focus, then the first tab stop, then the container.
	 */
	initialFocus?: React.RefObject<HTMLElement | null>;
	/** Give focus back to the element that had it before the trap started. */
	returnFocus?: boolean;
	/** Ref to the container. */
	ref?: React.Ref<HTMLDivElement>;
}

const TABBABLE_SELECTOR = [
	"a[href]",
	"area[href]",
	"button",
	"input",
	"select",
	"textarea",
	"summary",
	"iframe",
	"audio[controls]",
	"video[controls]",
	"[contenteditable]:not([contenteditable='false'])",
	"[tabindex]",
].join(",");

/** Active traps, outermost first. Only the last one enforces anything. */
const trapStack: HTMLElement[] = [];

/**
 * Add a trap above its ancestors but below any trap nested inside it. Child
 * effects run before parent effects, so a nested trap can register first.
 * @param container - The trap's container.
 */
function pushTrap(container: HTMLElement) {
	const nested = trapStack.findIndex((other) => container.contains(other));
	if (nested === -1) trapStack.push(container);
	else trapStack.splice(nested, 0, container);
}

/**
 * Remove a trap from the stack, wherever it sits.
 * @param container - The trap's container.
 */
function removeTrap(container: HTMLElement) {
	const index = trapStack.indexOf(container);
	if (index !== -1) trapStack.splice(index, 1);
}

/**
 * Whether a radio is skipped by Tab because another one in its group is checked.
 * @param element - Candidate tab stop.
 * @param all - Every candidate in the container.
 * @returns True when Tab would skip the element.
 */
function isSkippedRadio(element: HTMLElement, all: HTMLElement[]) {
	if (!(element instanceof HTMLInputElement) || element.type !== "radio") return false;
	if (element.checked || element.name === "") return false;
	return all.some(
		(other) =>
			other instanceof HTMLInputElement &&
			other.type === "radio" &&
			other.checked &&
			other.name === element.name &&
			other.form === element.form,
	);
}

/**
 * List the tab stops in a container, in DOM order.
 * @param container - Element to search.
 * @returns Elements the Tab key can reach.
 */
function getTabbable(container: HTMLElement): HTMLElement[] {
	const candidates = Array.from(container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)).filter(
		(element) =>
			element.tabIndex >= 0 &&
			!element.matches(":disabled, input[type='hidden']") &&
			element.closest("[inert], [hidden]") === null &&
			// Safari gained this in 17.4.
			(typeof element.checkVisibility !== "function" ||
				element.checkVisibility({ visibilityProperty: true })),
	);
	return candidates.filter((element) => !isSkippedRadio(element, candidates));
}

/**
 * Keeps keyboard focus inside its container while active, and gives it back
 * when it ends. Traps nest: only the innermost active one is enforced.
 *
 * It manages focus only. Add the role, name and Escape handling yourself, or
 * use Dialog, which already has them.
 * @example
 * ```tsx
 * <FocusTrap active={editing} role="group" aria-label="Edit row">…</FocusTrap>
 * ```
 * @returns A `div` around the children.
 */
function FocusTrap({
	active = true,
	initialFocus,
	returnFocus = true,
	ref,
	className,
	onFocusCapture,
	...props
}: FocusTrapProps) {
	const containerRef = React.useRef<HTMLDivElement>(null);
	const previousFocus = React.useRef<Element | null>(null);
	/** Last element focused in the React subtree, which includes portaled children. */
	const lastInside = React.useRef<EventTarget | null>(null);
	const options = React.useRef({ initialFocus, returnFocus });

	React.useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
		ref,
		() => containerRef.current,
	);

	React.useLayoutEffect(() => {
		options.current = { initialFocus, returnFocus };
	});

	// Insertion effects run before React applies `autoFocus`, so this still
	// sees the element that was focused before the trap appeared.
	React.useInsertionEffect(() => {
		if (active) previousFocus.current = document.activeElement;
	}, [active]);

	React.useEffect(() => {
		const container = containerRef.current;
		if (!active || !container) return;

		pushTrap(container);
		let pulling = false;
		let tabbedBackward = false;

		const isTop = () => trapStack[trapStack.length - 1] === container;

		/**
		 * Whether focus is inside, counting content a child has portaled out.
		 * @param element - Element to test.
		 * @returns True when the trap owns the element.
		 */
		const owns = (element: Element | null) =>
			element !== null && (container.contains(element) || element === lastInside.current);

		/**
		 * Focus the first or last tab stop, or the container when there is none.
		 * @param edge - Which end to focus.
		 */
		const focusEdge = (edge: "first" | "last") => {
			const stops = getTabbable(container);
			const stop = edge === "first" ? stops[0] : stops[stops.length - 1];
			(stop ?? container).focus();
		};

		/**
		 * Wrap Tab at the edges.
		 * @param event - Key event.
		 */
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Tab" || event.defaultPrevented || !isTop()) return;
			tabbedBackward = event.shiftKey;
			const current = document.activeElement;
			// Focus sits in portaled content, such as an open menu: its own
			// keyboard handling applies.
			if (current && !container.contains(current) && owns(current)) return;
			const stops = getTabbable(container);
			const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
			const outside = current === null || !container.contains(current);
			if (
				outside ||
				stops.length === 0 ||
				current === edge ||
				(event.shiftKey && current === container)
			) {
				event.preventDefault();
				focusEdge(event.shiftKey ? "last" : "first");
			}
		};

		/**
		 * Pull focus back when it lands outside. The flag stops an endless
		 * exchange with another library's trap: the other one wins.
		 * @param event - Focus event.
		 */
		const handleFocusIn = (event: FocusEvent) => {
			if (pulling || !isTop() || !(event.target instanceof Element) || owns(event.target)) return;
			pulling = true;
			focusEdge(tabbedBackward ? "last" : "first");
			pulling = false;
		};

		// Removing the focused child drops focus to the body without an event.
		const observer = new MutationObserver(() => {
			const lost = lastInside.current instanceof Node && !lastInside.current.isConnected;
			if (lost && isTop() && document.activeElement === document.body) container.focus();
		});

		document.addEventListener("keydown", handleKeyDown);
		document.addEventListener("focusin", handleFocusIn);
		observer.observe(container, { childList: true, subtree: true });

		if (isTop() && options.current.initialFocus?.current) {
			options.current.initialFocus.current.focus();
		} else if (isTop() && !container.contains(document.activeElement)) {
			focusEdge("first");
		}

		return () => {
			document.removeEventListener("keydown", handleKeyDown);
			document.removeEventListener("focusin", handleFocusIn);
			observer.disconnect();
			removeTrap(container);
			const current = document.activeElement;
			const previous = previousFocus.current;
			const focusIsOurs = current === null || current === document.body || owns(current);
			lastInside.current = null;
			// Leave focus alone when something else has already taken it.
			if (
				options.current.returnFocus &&
				focusIsOurs &&
				previous instanceof HTMLElement &&
				previous.isConnected
			) {
				previous.focus();
			}
		};
	}, [active]);

	return (
		<div
			tabIndex={-1}
			{...props}
			ref={containerRef}
			className={cn("outline-none", className)}
			onFocusCapture={(event) => {
				lastInside.current = event.target;
				onFocusCapture?.(event);
			}}
		/>
	);
}

export { FocusTrap };
