import { fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable.js";
import { resizableSchema } from "./resizable.schema.js";

/** Width of the mocked group; the test DOM has no layout. */
const WIDTH = 600;

beforeEach(() => {
	vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(WIDTH);
	vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(WIDTH);
	vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
		new DOMRect(0, 0, WIDTH, WIDTH),
	);
});
afterEach(() => {
	vi.restoreAllMocks();
});

const split = (props: React.ComponentProps<typeof ResizablePanelGroup> = {}) => (
	<ResizablePanelGroup {...props}>
		<ResizablePanel id="nav" defaultSize="50%" minSize="20%">
			Nav
		</ResizablePanel>
		<ResizableHandle withHandle className="extra" />
		<ResizablePanel id="main" defaultSize="50%">
			Main
		</ResizablePanel>
	</ResizablePanelGroup>
);
const handle = () => screen.getByRole("separator");

describe("Resizable", () => {
	it("renders both panels and a focusable handle with a hidden grip", () => {
		render(split());
		expect(screen.getByText("Nav")).toBeInTheDocument();
		expect(screen.getByText("Main")).toBeInTheDocument();
		expect(handle()).toHaveAttribute("tabindex", "0");
		expect(handle()).toHaveAttribute("aria-orientation", "vertical");
		expect(handle()).toHaveAttribute("aria-valuenow", "50");
		expect(handle()).toHaveClass("extra");
		expect(handle().querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("resizes with the arrow keys and stops at the minimum", () => {
		const onLayoutChange = vi.fn();
		render(split({ onLayoutChange }));
		handle().focus();
		fireEvent.keyDown(handle(), { key: "ArrowRight" });
		expect(Number(handle().getAttribute("aria-valuenow"))).toBeGreaterThan(50);
		expect(onLayoutChange).toHaveBeenLastCalledWith({
			nav: expect.any(Number),
			main: expect.any(Number),
		});
		fireEvent.keyDown(handle(), { key: "Home" });
		expect(handle()).toHaveAttribute("aria-valuenow", "20");
	});

	it("reads defaultLayout as a map of panel id to percentage", () => {
		render(split({ defaultLayout: { nav: 30, main: 70 } }));
		expect(handle()).toHaveAttribute("aria-valuenow", "30");
	});

	it("ignores the keyboard while disabled", () => {
		render(split({ disabled: true }));
		fireEvent.keyDown(handle(), { key: "ArrowRight" });
		expect(handle()).toHaveAttribute("aria-valuenow", "50");
	});

	it("documents sizes as percentages, not pixels", () => {
		for (const { code } of resizableSchema.examples) expect(code).not.toMatch(/Size=\{\d/);
	});
});
