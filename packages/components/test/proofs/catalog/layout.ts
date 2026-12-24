/*
 * jsdom lays nothing out, so everything measures zero. That hides the controls
 * of the few components that appear only when something does not fit. These
 * stand-ins say that it does not.
 */

/** The sizes one item measures. */
interface Sizes {
	/** Full height of an element's content. */
	scrollHeight?: number;
	/** The width an element takes. */
	width?: (element: Element) => number;
}

/** Sizes by catalog name. */
const SIZES: Readonly<Record<string, Sizes>> = {
	// Taller than any `maxHeight` in the demo, so there is something to unfold.
	spoiler: { scrollHeight: 1000 },
	// Room for two items and the button that opens the others.
	"overflow-list": { width: (element) => (element.matches("li") ? 80 : element.matches("span") ? 40 : 240) },
};

/**
 * Give an item the sizes it needs to show all of its controls.
 * @param name - The catalog name
 * @returns A function that makes everything measure zero again
 */
export function layOut(name: string): () => void {
	const { scrollHeight, width } = SIZES[name] ?? {};
	const undo: (() => void)[] = [];
	const replace = (key: "scrollHeight" | "getBoundingClientRect", descriptor: PropertyDescriptor) => {
		const own = Object.getOwnPropertyDescriptor(Element.prototype, key);
		if (!own) throw new Error(`Element has no ${key}`);
		Object.defineProperty(Element.prototype, key, { configurable: true, ...descriptor });
		undo.push(() => Object.defineProperty(Element.prototype, key, own));
	};
	if (scrollHeight !== undefined) replace("scrollHeight", { get: () => scrollHeight });
	if (width) {
		replace("getBoundingClientRect", {
			writable: true,
			value(this: Element) {
				return new DOMRect(0, 0, width(this), 0);
			},
		});
	}
	return () => {
		for (const step of undo) step();
	};
}
