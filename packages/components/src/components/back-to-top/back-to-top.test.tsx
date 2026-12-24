import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop, type BackToTopProps } from "./back-to-top.js";

const button = () => screen.queryByRole("button", { name: "Back to top" });
const windowScrollTo = vi.fn();
let reducedMotion = false;

/**
 * Scroll the window to a position.
 */
function scrollWindow(top: number) {
	vi.stubGlobal("scrollY", top);
	act(() => {
		window.dispatchEvent(new Event("scroll"));
	});
}

beforeEach(() => {
	reducedMotion = false;
	windowScrollTo.mockClear();
	vi.stubGlobal("scrollTo", windowScrollTo);
	const original = window.matchMedia.bind(window);
	vi.stubGlobal("matchMedia", (query: string) => {
		const list = original(query);
		Object.defineProperty(list, "matches", { value: reducedMotion });
		return list;
	});
});
afterEach(() => vi.unstubAllGlobals());

/**
 * Scrolling panel with its button.
 * @returns The test tree.
 */
function Panel(props: BackToTopProps) {
	const ref = React.useRef<HTMLDivElement>(null);
	return (
		<>
			<div ref={ref} data-testid="panel">
				Content
			</div>
			<BackToTop {...props} container={ref} />
		</>
	);
}

describe("BackToTop", () => {
	it("shows past the threshold and hides again", () => {
		render(<BackToTop threshold={100} />);
		expect(button()).toBeNull();
		scrollWindow(100);
		expect(button()).toBeNull();
		scrollWindow(101);
		expect(button()).toBeInTheDocument();
		scrollWindow(0);
		expect(button()).toBeNull();
	});

	it("scrolls the window smoothly and moves focus to the body", async () => {
		render(<BackToTop />);
		scrollWindow(500);
		await userEvent.click(screen.getByRole("button"));
		expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
		expect(document.body).toHaveFocus();
		act(() => document.body.blur());
		expect(document.body).not.toHaveAttribute("tabindex");
	});

	it("jumps without animation when motion is reduced", async () => {
		reducedMotion = true;
		render(<BackToTop />);
		scrollWindow(500);
		await userEvent.click(screen.getByRole("button"));
		expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
	});

	it("watches and scrolls a container, then focuses it", async () => {
		render(<Panel />);
		const panel = screen.getByTestId("panel");
		const scrollTo = vi.spyOn(panel, "scrollTo").mockImplementation(() => {});
		panel.scrollTop = 400;
		fireEvent.scroll(panel);
		await userEvent.click(screen.getByRole("button", { name: "Back to top" }));
		expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
		expect(windowScrollTo).not.toHaveBeenCalled();
		expect(panel).toHaveFocus();
	});

	it("focuses focusTarget when given", async () => {
		const target = React.createRef<HTMLHeadingElement>();
		render(
			<>
				<h1 ref={target}>Title</h1>
				<BackToTop focusTarget={target} />
			</>,
		);
		scrollWindow(500);
		await userEvent.click(screen.getByRole("button"));
		expect(screen.getByRole("heading")).toHaveFocus();
	});

	it("lets onClick cancel the jump, and forwards ref, className and children", async () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(
			<BackToTop ref={ref} className="extra" onClick={(event) => event.preventDefault()}>
				Top
			</BackToTop>,
		);
		scrollWindow(500);
		expect(ref.current).toHaveAccessibleName("Top");
		expect(ref.current).toHaveClass("extra");
		await userEvent.click(screen.getByRole("button"));
		expect(windowScrollTo).not.toHaveBeenCalled();
	});
});
