import { act, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollShadow } from "./scroll-shadow.js";

/** Give every element the same scroll geometry, which happy-dom does not compute. */
function mockGeometry(
	geometry: Partial<
		Record<"scrollHeight" | "clientHeight" | "scrollWidth" | "clientWidth", number>
	>,
) {
	for (const name of ["scrollHeight", "clientHeight", "scrollWidth", "clientWidth"] as const) {
		// happy-dom splits these between the two prototypes.
		const owner = Object.hasOwn(HTMLElement.prototype, name)
			? HTMLElement.prototype
			: Element.prototype;
		vi.spyOn(owner, name, "get").mockReturnValue(geometry[name] ?? 0);
	}
}

const tall = { scrollHeight: 300, clientHeight: 100 };
const wide = { scrollWidth: 300, clientWidth: 100 };

/**
 * Scroll an element to a position.
 */
function scrollTo(element: HTMLElement, position: { top?: number; left?: number }) {
	if (position.top !== undefined) element.scrollTop = position.top;
	if (position.left !== undefined) element.scrollLeft = position.left;
	fireEvent.scroll(element);
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("ScrollShadow", () => {
	it("fades only the edges with more content", () => {
		mockGeometry(tall);
		render(<ScrollShadow aria-label="List">Items</ScrollShadow>);
		const region = screen.getByRole("region", { name: "List" });
		expect(region).toHaveAttribute("data-shadow-bottom");
		expect(region).not.toHaveAttribute("data-shadow-top");
		scrollTo(region, { top: 80 });
		expect(region).toHaveAttribute("data-shadow-top");
		expect(region).toHaveAttribute("data-shadow-bottom");
		scrollTo(region, { top: 200 });
		expect(region).toHaveAttribute("data-shadow-top");
		expect(region).not.toHaveAttribute("data-shadow-bottom");
	});

	it("is a tab stop only when it can scroll", () => {
		mockGeometry({ scrollHeight: 100, clientHeight: 100 });
		const { unmount } = render(<ScrollShadow aria-label="List">Items</ScrollShadow>);
		expect(screen.getByRole("region")).not.toHaveAttribute("tabindex");
		unmount();
		vi.restoreAllMocks();
		mockGeometry(tall);
		render(<ScrollShadow aria-label="List">Items</ScrollShadow>);
		expect(screen.getByRole("region")).toHaveAttribute("tabindex", "0");
	});

	it("tracks horizontal scrolling and ignores the other axis", () => {
		mockGeometry({ ...tall, ...wide });
		render(
			<ScrollShadow orientation="horizontal" aria-label="Row">
				Items
			</ScrollShadow>,
		);
		const region = screen.getByRole("region");
		expect(region).toHaveAttribute("data-shadow-right");
		expect(region).not.toHaveAttribute("data-shadow-left");
		expect(region).not.toHaveAttribute("data-shadow-bottom");
		scrollTo(region, { left: 200 });
		expect(region).toHaveAttribute("data-shadow-left");
		expect(region).not.toHaveAttribute("data-shadow-right");
	});

	it("starts at the right edge in right-to-left text", () => {
		mockGeometry(wide);
		render(
			<div dir="rtl" style={{ direction: "rtl" }}>
				<ScrollShadow orientation="horizontal" aria-label="Row">
					Items
				</ScrollShadow>
			</div>,
		);
		const region = screen.getByRole("region");
		expect(region).toHaveAttribute("data-shadow-left");
		expect(region).not.toHaveAttribute("data-shadow-right");
	});

	it("re-measures when the content resizes, and stops observing on unmount", () => {
		const callbacks: Array<() => void> = [];
		const disconnect = vi.fn();
		vi.stubGlobal(
			"ResizeObserver",
			class {
				constructor(callback: () => void) {
					callbacks.push(callback);
				}
				observe = vi.fn();
				unobserve = vi.fn();
				disconnect = disconnect;
			},
		);
		mockGeometry({ scrollHeight: 100, clientHeight: 100 });
		const { unmount } = render(<ScrollShadow aria-label="List">Items</ScrollShadow>);
		expect(screen.getByRole("region")).not.toHaveAttribute("data-shadow-bottom");
		vi.restoreAllMocks();
		mockGeometry(tall);
		act(() => {
			for (const callback of callbacks) callback();
		});
		expect(screen.getByRole("region")).toHaveAttribute("data-shadow-bottom");
		unmount();
		expect(disconnect).toHaveBeenCalled();
	});

	it("forwards both refs and className", () => {
		const outer = React.createRef<HTMLDivElement>();
		const viewport = React.createRef<HTMLDivElement>();
		render(
			<ScrollShadow ref={outer} viewportRef={viewport} className="h-40" aria-label="List">
				Items
			</ScrollShadow>,
		);
		expect(outer.current).toHaveClass("h-40");
		expect(viewport.current).toBe(screen.getByRole("region"));
		expect(outer.current).toContainElement(viewport.current);
	});

	it("outlines the root in forced colors, where the ring disappears", () => {
		render(<ScrollShadow data-testid="root">Items</ScrollShadow>);
		expect(screen.getByTestId("root")).toHaveClass(
			"forced-colors:has-[>[data-scroll-viewport]:focus-visible]:[outline:2px_solid_CanvasText]",
		);
	});
});
