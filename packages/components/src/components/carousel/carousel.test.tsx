import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	Carousel,
	CarouselContent,
	CarouselDots,
	CarouselItem,
	CarouselNext,
	CarouselPlayPause,
	CarouselPrevious,
	type CarouselProps,
} from "./carousel.js";

const SIZE = 100;
/** The engine parses the computed margin, which the test DOM leaves empty. */
const NO_MARGIN = { margin: "0px" };
let reducedMotion = false;

/**
 * Position of a slide among its siblings, or 0 for any other element.
 * @param element - The element to measure
 * @returns The offset in pixels
 */
function slideOffset(element: HTMLElement): number {
	if (element.getAttribute("aria-roledescription") !== "slide") return 0;
	return [...(element.parentElement?.children ?? [])].indexOf(element) * SIZE;
}

beforeEach(() => {
	vi.useFakeTimers();
	reducedMotion = false;
	// The engine reads layout, which the test DOM does not have.
	const proto = HTMLElement.prototype;
	vi.spyOn(proto, "offsetWidth", "get").mockReturnValue(SIZE);
	vi.spyOn(proto, "offsetHeight", "get").mockReturnValue(SIZE);
	vi.spyOn(proto, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
		// Slides run the other way from right to left.
		const rtl = this.closest("[dir=rtl]") !== null;
		return slideOffset(this) * (rtl ? -1 : 1);
	});
	vi.spyOn(proto, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
		return slideOffset(this);
	});
	vi.spyOn(window, "matchMedia").mockImplementation((query) => {
		const list = new EventTarget();
		return Object.assign(list, {
			matches: reducedMotion && query.includes("reduced-motion"),
			media: query,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
		});
	});
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

/**
 * Render three slides with every control.
 * @param props - Props for the carousel
 * @returns The render result
 */
function setup(props: CarouselProps = {}) {
	const view = (extra: CarouselProps) => (
		<Carousel aria-label="Stories" {...props} {...extra}>
			<CarouselPlayPause />
			{/* The test DOM does not derive a computed direction from `dir`. */}
			<CarouselContent style={{ direction: props.dir === "rtl" ? "rtl" : "ltr" }}>
				<CarouselItem style={NO_MARGIN}>One</CarouselItem>
				<CarouselItem style={NO_MARGIN}>
					Two <input aria-label="Answer" />
				</CarouselItem>
				<CarouselItem style={NO_MARGIN}>Three</CarouselItem>
			</CarouselContent>
			<CarouselPrevious />
			<CarouselDots />
			<CarouselNext />
		</Carousel>
	);
	const result = render(view({}));
	return { ...result, update: (extra: CarouselProps) => result.rerender(view(extra)) };
}

/**
 * Read which dot is marked as current.
 * @returns Its accessible name
 */
function currentDot(): string | null {
	const dots = screen.getByRole("group", { name: "Choose slide" });
	return dots.querySelector("[aria-current=true]")?.getAttribute("aria-label") ?? null;
}

const next = () => screen.getByRole("button", { name: "Next slide" });
const previous = () => screen.getByRole("button", { name: "Previous slide" });

describe("Carousel", () => {
	it("follows the carousel pattern: role descriptions, names and controls", () => {
		setup();
		const root = screen.getByRole("region", { name: "Stories" });
		expect(root).toHaveAttribute("aria-roledescription", "carousel");
		const slide = screen.getByRole("group", { name: "2 of 3" });
		expect(slide).toHaveAttribute("aria-roledescription", "slide");
		const controlled = document.getElementById(next().getAttribute("aria-controls") ?? "");
		expect(controlled).toContainElement(slide);
	});

	it("moves with the buttons, announces moves, and stops at the ends without losing focus", () => {
		const onIndexChange = vi.fn();
		setup({ onIndexChange });
		expect(previous()).toHaveAttribute("aria-disabled", "true");
		expect(screen.queryByText("Slide 1 of 3")).not.toBeInTheDocument();
		next().focus();
		fireEvent.click(next());
		expect(currentDot()).toBe("Go to slide 2");
		expect(screen.getByText("Slide 2 of 3")).toHaveAttribute("aria-live", "polite");
		fireEvent.click(next());
		fireEvent.click(next());
		expect(onIndexChange.mock.calls).toEqual([[1], [2]]);
		expect(next()).toHaveAttribute("aria-disabled", "true");
		expect(next()).toHaveFocus();
	});

	it("moves with the dots", () => {
		setup();
		fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));
		expect(currentDot()).toBe("Go to slide 3");
	});

	it.each([
		["horizontal", undefined, "ArrowRight", "ArrowLeft"],
		["horizontal", "rtl", "ArrowLeft", "ArrowRight"],
		["vertical", undefined, "ArrowDown", "ArrowUp"],
	] as const)("moves %s %s with %s and %s", (orientation, dir, forward, back) => {
		setup({ orientation, dir });
		fireEvent.keyDown(next(), { key: forward });
		expect(currentDot()).toBe("Go to slide 2");
		fireEvent.keyDown(next(), { key: back });
		expect(currentDot()).toBe("Go to slide 1");
	});

	it("leaves the arrow keys to a text field inside a slide", () => {
		setup();
		fireEvent.keyDown(screen.getByLabelText("Answer"), { key: "ArrowRight" });
		expect(currentDot()).toBe("Go to slide 1");
	});

	it("wraps when looping", () => {
		setup({ loop: true });
		fireEvent.click(previous());
		expect(currentDot()).toBe("Go to slide 3");
	});

	it("follows a controlled index, and undoes moves the parent does not accept", () => {
		const onIndexChange = vi.fn();
		const { update } = setup({ index: 0, onIndexChange });
		update({ index: 2 });
		expect(currentDot()).toBe("Go to slide 3");
		expect(onIndexChange).not.toHaveBeenCalled();
		fireEvent.click(previous());
		expect(onIndexChange).toHaveBeenCalledExactlyOnceWith(1);
		expect(currentDot()).toBe("Go to slide 3");
	});

	it("starts at defaultIndex", () => {
		setup({ defaultIndex: 1 });
		expect(currentDot()).toBe("Go to slide 2");
	});

	it("stays on the current slide when an option changes", () => {
		const onIndexChange = vi.fn();
		const { update } = setup({ onIndexChange });
		fireEvent.click(next());
		fireEvent.click(next());
		onIndexChange.mockClear();
		update({ loop: true });
		expect(currentDot()).toBe("Go to slide 3");
		expect(onIndexChange).not.toHaveBeenCalled();
		// The new option is in use.
		fireEvent.click(next());
		expect(currentDot()).toBe("Go to slide 1");
	});

	it("follows a change of the page's direction and stays on the slide", async () => {
		setup();
		fireEvent.click(next());
		const viewport = document.getElementById(next().getAttribute("aria-controls") ?? "");
		await act(async () => {
			for (const element of [viewport, ...(viewport?.querySelectorAll<HTMLElement>("*") ?? [])]) {
				if (element) element.style.direction = "rtl";
			}
			document.documentElement.dir = "rtl";
		});
		expect(currentDot()).toBe("Go to slide 2");
		fireEvent.keyDown(next(), { key: "ArrowLeft" });
		expect(currentDot()).toBe("Go to slide 3");
		document.documentElement.removeAttribute("dir");
	});

	it("forwards refs and className, and renders on the server", () => {
		const root = createRef<HTMLElement>();
		const content = createRef<HTMLDivElement>();
		const view = (
			<Carousel ref={root} className="custom">
				<CarouselContent ref={content} className="h-40">
					<CarouselItem>One</CarouselItem>
				</CarouselContent>
			</Carousel>
		);
		render(view);
		expect(root.current).toHaveClass("custom");
		expect(content.current).toHaveClass("h-40");
		expect(renderToString(view)).toContain("One");
	});

	it("explains a part used on its own", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<CarouselNext />)).toThrow("CarouselNext must be used inside Carousel.");
	});
});

describe("Carousel autoplay", () => {
	/**
	 * Let time pass.
	 * @param ms - Milliseconds
	 */
	const wait = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));

	it("rotates, returns to the start, and stays quiet while doing so", () => {
		setup({ autoplay: 1000 });
		wait(1000);
		expect(currentDot()).toBe("Go to slide 2");
		expect(screen.queryByText(/^Slide \d/)).not.toBeInTheDocument();
		wait(1000);
		wait(1000);
		expect(currentDot()).toBe("Go to slide 1");
	});

	it("pauses on hover and on focus, and resumes after", () => {
		setup({ autoplay: 1000 });
		const root = screen.getByRole("region");
		fireEvent.pointerEnter(root, { pointerType: "mouse" });
		wait(5000);
		expect(currentDot()).toBe("Go to slide 1");
		fireEvent.pointerLeave(root);
		act(() => next().focus());
		wait(5000);
		expect(currentDot()).toBe("Go to slide 1");
		act(() => next().blur());
		wait(1000);
		expect(currentDot()).toBe("Go to slide 2");
	});

	it("does not start with reduced motion, but can be started", () => {
		reducedMotion = true;
		setup({ autoplay: 1000 });
		wait(5000);
		expect(currentDot()).toBe("Go to slide 1");
		fireEvent.click(screen.getByRole("button", { name: "Start slide rotation" }));
		wait(1000);
		expect(currentDot()).toBe("Go to slide 2");
	});

	it("stops for good from the pause button", () => {
		setup({ autoplay: 1000 });
		fireEvent.click(screen.getByRole("button", { name: "Stop slide rotation" }));
		wait(5000);
		expect(currentDot()).toBe("Go to slide 1");
	});

	it("has no pause button without autoplay, and clears its timer on unmount", () => {
		const { unmount } = setup();
		expect(screen.queryByRole("button", { name: /rotation/ })).not.toBeInTheDocument();
		unmount();
		const clear = vi.spyOn(globalThis, "clearInterval");
		setup({ autoplay: 1000 }).unmount();
		expect(clear).toHaveBeenCalled();
	});
});

it("keeps the dots visible in high contrast mode", () => {
	setup();
	const dots = document.querySelectorAll('[aria-label^="Go to slide"] > span');
	expect(dots.length).toBeGreaterThan(0);
	for (const dot of dots) expect(dot).toHaveClass("forced-colors:bg-[ButtonText]");
});
