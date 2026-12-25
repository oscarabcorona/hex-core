import { type Fiber, rootFiber } from "../explore.js";

const HOST_ELEMENT = 5;

/** What a pointer or the keyboard can act on. */
const CONTROL =
	"a[href], button, input:not([type=hidden]), select, textarea, summary, label, [tabindex], [contenteditable=true], [role=option], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=tab], [role=treeitem]";

/** Handlers that react to a pointer without a click. */
const HOVER = ["onPointerEnter", "onPointerMove", "onPointerOver", "onMouseEnter", "onMouseMove", "onMouseOver"];

/** Most controls of one kind to try. The first two and the last stand for the rest. */
const PER_KIND = 3;

/** Which part of a demo to explore: one element of a component, or the whole demo. */
export type Scope = { type: unknown; nth: number } | "demo";

/**
 * Find every element of a component that a demo shows, not counting those inside another of the same.
 * @param container - Where React is mounted
 * @param type - The component
 * @returns Its fibers, in page order
 */
function instancesOf(container: Element, type: unknown): Fiber[] {
	const found: Fiber[] = [];
	const visit = (fiber: Fiber | null): void => {
		for (let node = fiber; node; node = node.sibling) {
			if (node.type !== null && node.type === type) found.push(node);
			else visit(node.child);
		}
	};
	visit(rootFiber(container).child);
	return found;
}

/**
 * Find the elements in a part of a demo, including in portals.
 * @param container - Where React is mounted
 * @param scope - The part
 * @returns Its elements, or those of the whole demo while the part is not on the page
 */
export function elementsOf(container: Element, scope: Scope): Set<Element> {
	const start = scope === "demo" ? undefined : instancesOf(container, scope.type)[scope.nth];
	const found = new Set<Element>();
	const collect = (fiber: Fiber): void => {
		if (fiber.tag === HOST_ELEMENT && fiber.stateNode instanceof Element) {
			// Markup set as HTML has no fibers of its own.
			for (const element of [fiber.stateNode, ...fiber.stateNode.querySelectorAll("*")]) found.add(element);
		}
		for (let child = fiber.child; child; child = child.sibling) collect(child);
	};
	collect(start ?? rootFiber(container));
	return found;
}

/**
 * Choose what to explore: the first element of the item's own component that
 * has a control, then of its other components, then the whole demo, where a
 * button beside the component may be what drives it.
 * @param container - Where React is mounted
 * @param types - The item's components, its main one first
 * @returns The part to explore
 */
export function scopeOf(container: Element, types: readonly unknown[]): Scope {
	const all = types.flatMap((type) => instancesOf(container, type).map((_, nth): Scope => ({ type, nth })));
	const hasControls = (scope: Scope) => controlsIn(elementsOf(container, scope)).total > 0 || [...elementsOf(container, scope)].some((element) => handles(element, "onContextMenu"));
	return all.find(hasControls) ?? (hasControls("demo") ? "demo" : (all[0] ?? "demo"));
}

/** Things in front of the page. */
export const LAYER = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/**
 * Find what covers the rest of the page.
 * @returns The modal opened last, if one is open
 */
export function openModal(): Element | undefined {
	return [...document.querySelectorAll("[aria-modal=true]:not([data-state=closed], [hidden]), dialog[data-test-modal]")].at(-1);
}

/**
 * Whether an element is in a modal, or in a list or menu that was opened from it.
 * @param modal - What covers the page
 * @param element - The element
 * @returns False when it is behind the modal
 */
export function isInFrontOf(modal: Element, element: Element): boolean {
	if (modal.contains(element)) return true;
	const layer = element.closest(LAYER);
	// What opens later is put later on the page.
	return layer !== null && Boolean(modal.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** What an element and everything around it let a pointer do. */
interface Surface {
	/** Whether it is on the screen. */
	shown: boolean;
	/** Whether it takes the pointer. */
	takesPointer: boolean;
}

/** What is known of the page at one moment. Reading styles is slow, and a page's controls share their parents. */
export interface Look {
	modal: Element | undefined;
	surfaces: Map<Element, Surface>;
}

/**
 * Start to look at the page as it is now.
 * @returns What to pass to each question about this same page
 */
export function look(): Look {
	return { modal: openModal(), surfaces: new Map() };
}

/**
 * Read whether an element is shown and takes the pointer, with what is around it.
 * @param node - The element
 * @param surfaces - What was read before
 * @returns What it lets a pointer do
 */
function surfaceOf(node: Element, surfaces: Map<Element, Surface>): Surface {
	const known = surfaces.get(node);
	if (known) return known;
	const around = node.parentElement ? surfaceOf(node.parentElement, surfaces) : { shown: true, takesPointer: true };
	const { display, visibility, pointerEvents } = getComputedStyle(node);
	const own = node instanceof HTMLElement ? node.style.pointerEvents : "";
	const surface = {
		shown: around.shown && display !== "none" && visibility !== "hidden",
		takesPointer: own !== "" ? own !== "none" : !(node instanceof HTMLElement && pointerEvents === "none") && around.takesPointer,
	};
	surfaces.set(node, surface);
	return surface;
}

/**
 * Whether a pointer can reach an element: it is not hidden, and nothing modal covers it.
 * @param element - The element
 * @param now - The page at this moment
 * @returns True when a click lands on it
 */
export function isReachable(element: Element, now: Look = look()): boolean {
	const { modal, surfaces } = now;
	if (!element.isConnected) return false;
	if (modal && !isInFrontOf(modal, element)) return false;
	if (element.closest("[inert], [hidden], [data-aria-hidden=true], [data-radix-focus-guard], [data-base-ui-inert]")) return false;
	const { shown, takesPointer } = surfaceOf(element, surfaces);
	return shown && takesPointer;
}

/**
 * Whether React handles an event on an element itself.
 * @param element - The element
 * @param events - Handler names, such as `onClick`
 * @returns True when it has one of them
 */
export function handles(element: Element, ...events: readonly string[]): boolean {
	const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
	const props: unknown = key ? Reflect.get(element, key) : null;
	return typeof props === "object" && props !== null && events.some((name) => name in props);
}

/**
 * Whether an element or something around it listens for a pointer passing over.
 * @param element - The element
 * @param within - Where to stop looking
 * @returns True when hovering may do something
 */
function reactsToHover(element: Element, within: ReadonlySet<Element>): boolean {
	for (let node: Element | null = element; node && within.has(node); node = node.parentElement) {
		if (handles(node, ...HOVER)) return true;
	}
	return false;
}

/** A control on the page now. */
export interface Control {
	/** A name for reports, unique on the page. */
	name: string;
	/** The element. */
	element: Element;
	/** Whether pointing at it may do something. */
	hovers: boolean;
}

/** The controls to try, and how many there are in all. */
export interface Controls {
	/** The ones to try. */
	tried: Control[];
	/** Every one a pointer can reach. */
	total: number;
}

/**
 * Find the controls among some elements. Of many alike, such as the days of
 * a calendar, the first two and the last stand for the rest.
 * @param elements - Where to look
 * @returns The controls, in page order
 */
export function controlsIn(elements: ReadonlySet<Element>): Controls {
	const now = look();
	// Radix puts hidden stops around some menus that only pass focus on.
	const all = [...document.querySelectorAll(CONTROL)].filter((element) => elements.has(element) && !element.matches("span[aria-hidden=true]") && isReachable(element, now));
	const kinds = new Map<string, Element[]>();
	for (const element of all) {
		const flags = ["disabled", "aria-disabled", "aria-selected", "aria-checked", "aria-pressed", "aria-expanded", "aria-current", "aria-haspopup"]
			.map((name) => element.getAttribute(name) ?? "")
			.join("/");
		const own = `${element.tagName} ${element.getAttribute("role")} ${element.getAttribute("type")} ${flags} ${element.className}`;
		kinds.set(own, [...(kinds.get(own) ?? []), element]);
	}
	const kept = new Set([...kinds.values()].flatMap((same) => (same.length <= PER_KIND ? same : [...same.slice(0, PER_KIND - 1), ...same.slice(-1)])));
	const names = new Map<string, number>();
	const tried = all.filter((element) => kept.has(element)).map((element): Control => {
		const label = element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 24) ?? "";
		const base = `${element.getAttribute("role") ?? element.tagName.toLowerCase()} "${label}"`;
		const count = (names.get(base) ?? 0) + 1;
		names.set(base, count);
		return { name: count === 1 ? base : `${base} #${count}`, element, hovers: reactsToHover(element, elements) };
	});
	return { tried, total: all.length };
}
