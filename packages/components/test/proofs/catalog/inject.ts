import { createElement, isValidElement, type ReactNode } from "react";

/** The options to force while a demo renders: prop names and values, by component function. */
export type Forced = ReadonlyMap<unknown, Readonly<Record<string, string | boolean | undefined>>>;

let current: Forced = new Map();
/** The first place in the demo that uses each component. Only that one is changed. */
let sites = new Map<unknown, string>();

/**
 * Choose the options to force from now on. An empty map leaves demos as written.
 * @param forced - The options by component
 */
export function force(forced: Forced): void {
	current = forced;
	sites = new Map();
}

/**
 * Which components had an option forced since {@link force}.
 * @returns The component functions
 */
export function reached(): ReadonlySet<unknown> {
	return new Set(sites.keys());
}

/**
 * Apply the forced options to one element.
 * @param type - The element's type
 * @param props - Its props as written
 * @param site - Where a demo writes it, or null for shipped code
 * @returns The props to use
 */
export function injected(type: unknown, props: Record<string, unknown>, site: string | null): Record<string, unknown> {
	const forced = site === null ? undefined : current.get(type);
	if (!forced || site === null) return props;
	const first = sites.get(type);
	if (first === undefined) sites.set(type, site);
	else if (first !== site) return props;
	const next = { ...props, ...forced };
	// `asChild` merges into one element, so text needs one around it, and a form control needs one at all.
	// A part that draws an `icon` of its own puts it inside that element, which an input can't hold.
	if (forced.asChild === true && !isValidElement(next.children)) {
		const child = next.children == null ? ("icon" in next ? createElement("a", { href: "#item" }) : createElement("input")) : createElement("a", { href: "#item" }, asNode(next.children));
		return { ...next, children: child };
	}
	return next;
}

/**
 * Narrow the children of an element.
 * @param value - The `children` prop
 * @returns The same value, or null when React can't render it
 */
function asNode(value: unknown): ReactNode {
	return typeof value === "string" || typeof value === "number" || Array.isArray(value) || isValidElement(value) ? value : null;
}
