import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

/*
 * The shims below fill gaps in the test DOM. happy-dom (the default) ships
 * all three, so they only install under a DOM that lacks them, such as a
 * file that opts back into jsdom.
 *
 * ResizeObserver: Radix primitives that read element size (Slider,
 * ScrollArea, Tabs) crash on mount without it. A no-op shim is sufficient,
 * since tests assert ARIA wiring, not layout. Vitest makes `window` the
 * global object, so setting it on `globalThis` covers `window` too.
 */
if (typeof globalThis.ResizeObserver === "undefined") {
	const Stub = class {
		constructor(readonly callback: ResizeObserverCallback) {}
		observe(): void {}
		unobserve(): void {}
		disconnect(): void {}
	};
	globalThis.ResizeObserver = Stub;
}

/*
 * Element.scrollIntoView: cmdk calls it when the
 * active item changes (e.g. opening a Combobox), which would otherwise crash
 * any test that opens a cmdk-backed component.
 */
if (
	typeof Element !== "undefined" &&
	typeof Element.prototype.scrollIntoView !== "function"
) {
	Element.prototype.scrollIntoView = function scrollIntoView(): void {};
}

/*
 * document.elementFromPoint: input-otp uses it for
 * caret-position handling and crashes inside a setTimeout if absent. A no-op
 * shim is sufficient — tests assert wiring + state, not pointer behavior.
 */
if (
	typeof document !== "undefined" &&
	typeof document.elementFromPoint !== "function"
) {
	document.elementFromPoint = (): null => null;
}

// Avoid leaked DOM between tests — each test gets a clean slate.
afterEach(() => {
	cleanup();
});
