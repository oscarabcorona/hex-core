import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Pulse } from "../src/components/pulse/pulse.js";
import { Bounce } from "../src/components/bounce/bounce.js";
import { Shine } from "../src/components/shine/shine.js";
import { Marquee } from "../src/components/marquee/marquee.js";
import { Shake } from "../src/components/shake/shake.js";
import { Parallax } from "../src/components/parallax/parallax.js";
import { PageTransition } from "../src/components/page-transition/page-transition.js";
import { MotionConfig } from "../src/react/MotionConfig.js";

/**
 * Coverage for the 7 wrappers that don't go through the recording driver
 * (they call `el.animate()` directly OR don't animate at all). We check
 * the rendered DOM shape, the reduced-motion bypass, and consumer-prop
 * pass-through. WAAPI side-effects are hard to introspect under the test DOM's
 * shim, so these tests stay structural.
 */

describe("Pulse", () => {
	it("renders the host wrapper with children + className", () => {
		const { container } = render(
			<MotionConfig reducedMotion="always">
				<Pulse className="probe">heart</Pulse>
			</MotionConfig>,
		);
		const node = container.querySelector(".probe");
		expect(node).toBeTruthy();
		expect(node?.textContent).toBe("heart");
	});
});

describe("Bounce", () => {
	it("starts at opacity 0 under user-mode (animation will fade it in)", () => {
		render(<Bounce>landing</Bounce>);
		const el = screen.getByText("landing") as HTMLElement;
		expect(el.style.opacity).toBe("0");
	});
	it("shows at once under reduced-motion (no flicker)", () => {
		render(
			<MotionConfig reducedMotion="always">
				<Bounce>landing</Bounce>
			</MotionConfig>,
		);
		const el = screen.getByText("landing") as HTMLElement;
		expect(el.style.opacity).toBe("1");
	});
});

describe("Shine", () => {
	it("paints an inline gradient and a starting backgroundPosition", () => {
		render(<Shine className="probe">overlay</Shine>);
		const el = screen.getByText("overlay") as HTMLElement;
		expect(el.style.backgroundImage).toContain("linear-gradient");
		// the test DOM normalizes the unitless 0 to 0px in inline styles.
		expect(el.style.backgroundPosition).toMatch(/^-100% 0(px)?$/);
	});
	it("accepts a consumer-supplied color", () => {
		render(<Shine color="rgb(0, 128, 255)">x</Shine>);
		const el = screen.getByText("x") as HTMLElement;
		expect(el.style.backgroundImage).toContain("rgb(0, 128, 255)");
	});
});

describe("Marquee", () => {
	it("renders two duplicated track halves; the second is aria-hidden", () => {
		const { container } = render(
			<Marquee>
				<span>logo</span>
			</Marquee>,
		);
		const ariaHidden = container.querySelectorAll('[aria-hidden="true"]');
		expect(ariaHidden.length).toBeGreaterThanOrEqual(1);
		// Both copies of `logo` must be rendered
		const logos = screen.getAllByText("logo");
		expect(logos).toHaveLength(2);
	});
});

describe("Shake", () => {
	it("renders the host element + child unchanged on first render", () => {
		render(
			<Shake trigger={0}>
				<input data-testid="probe" />
			</Shake>,
		);
		expect(screen.getByTestId("probe")).toBeTruthy();
	});
	it("does not crash when trigger changes under reduced-motion", () => {
		const { rerender } = render(
			<MotionConfig reducedMotion="always">
				<Shake trigger={0}>
					<input data-testid="probe" />
				</Shake>
			</MotionConfig>,
		);
		rerender(
			<MotionConfig reducedMotion="always">
				<Shake trigger={1}>
					<input data-testid="probe" />
				</Shake>
			</MotionConfig>,
		);
		expect(screen.getByTestId("probe")).toBeTruthy();
	});
});

describe("Parallax", () => {
	it("pins translation to 0 under reduced-motion", () => {
		render(
			<MotionConfig reducedMotion="always">
				<Parallax offset={100}>content</Parallax>
			</MotionConfig>,
		);
		const el = screen.getByText("content") as HTMLElement;
		expect(el.style.transform).toBe("translateY(0px)");
	});
	it("respects the axis prop", () => {
		render(
			<MotionConfig reducedMotion="always">
				<Parallax offset={50} axis="x">
					content
				</Parallax>
			</MotionConfig>,
		);
		const el = screen.getByText("content") as HTMLElement;
		expect(el.style.transform).toBe("translateX(0px)");
	});
});

describe("PageTransition", () => {
	it("wraps children in a keyed Motion.div inside Presence", () => {
		const { container } = render(
			<PageTransition pageKey="/home">
				<section data-testid="page">home</section>
			</PageTransition>,
		);
		// Presence + Motion.div renders the section through; we verify the
		// child is in the DOM.
		expect(container.querySelector('[data-testid="page"]')).toBeTruthy();
	});
	it("re-renders when pageKey changes (route change)", async () => {
		const { rerender } = render(
			<PageTransition pageKey="/home">
				<section>home</section>
			</PageTransition>,
		);
		expect(screen.getByText("home")).toBeTruthy();
		rerender(
			<PageTransition pageKey="/docs">
				<section>docs</section>
			</PageTransition>,
		);
		// Both may exist briefly during the exit animation; the new one must
		// be present.
		await act(async () => {
			await Promise.resolve();
		});
		expect(screen.getByText("docs")).toBeTruthy();
	});
});

describe("Marquee motion", () => {
	afterEach(() => vi.restoreAllMocks());

	/** Render and return the transforms the track moves between. */
	function travel(props: React.ComponentProps<typeof Marquee>, dir: "ltr" | "rtl" = "ltr") {
		const animate = vi.spyOn(Element.prototype, "animate");
		render(
			<div style={{ direction: dir }}>
				<Marquee {...props}>x</Marquee>
			</div>,
		);
		const frames = animate.mock.calls[0]?.[0];
		return Array.isArray(frames) ? frames.map((frame) => frame.transform) : [];
	}

	it("never moves the track off its own side", () => {
		const away = "translateX(calc(-1 * (50% + 0px)))";
		expect(travel({ direction: "left" })).toEqual(["translateX(0)", away]);
		vi.restoreAllMocks();
		expect(travel({ direction: "right" })).toEqual([away, "translateX(0)"]);
		vi.restoreAllMocks();
		expect(travel({ direction: "down" })[0]).toBe("translateY(calc(-1 * (50% + 0px)))");
	});

	it("mirrors the travel in a right-to-left page", () => {
		expect(travel({ direction: "left" }, "rtl")).toEqual([
			"translateX(calc(1 * (50% + 0px)))",
			"translateX(0)",
		]);
	});

	it("counts half the gap, so the loop has no jump", () => {
		expect(travel({ gap: 40 })[1]).toBe("translateX(calc(-1 * (50% + 20px)))");
	});

	it("takes the copied links out of the tab order", () => {
		const { container } = render(
			<Marquee>
				<a href="#a">logo</a>
			</Marquee>,
		);
		const links = [...container.querySelectorAll("a")];
		expect(links.map((link) => link.getAttribute("tabindex"))).toEqual([null, "-1"]);
	});

	it("stays paused while focused, even when the pointer leaves", () => {
		const animate = vi.spyOn(Element.prototype, "animate");
		render(
			<Marquee className="probe">
				<a href="#a">logo</a>
			</Marquee>,
		);
		const animation = animate.mock.results[0]?.value;
		const link = screen.getAllByText("logo")[0];
		fireEvent.mouseEnter(document.querySelector(".probe") ?? document.body);
		act(() => link.focus());
		fireEvent.mouseLeave(document.querySelector(".probe") ?? document.body);
		expect(animation.playState).toBe("paused");
		act(() => link.blur());
		expect(animation.playState).toBe("running");
	});

	it("scrolls on when the focused item is removed", async () => {
		const animate = vi.spyOn(Element.prototype, "animate");
		// Its own state, so that Marquee itself does not render again.
		function Notice() {
			const [open, setOpen] = useState(true);
			return open ? <button onClick={() => setOpen(false)}>dismiss</button> : null;
		}
		render(
			<Marquee>
				<Notice />
				<a href="#a">more</a>
			</Marquee>,
		);
		const animation = animate.mock.results[0]?.value;
		const button = screen.getAllByText("dismiss")[0];
		act(() => button.focus());
		expect(animation.playState).toBe("paused");
		// Browsers send no blur event to React when the element goes away.
		const swallow = (event: Event) => event.stopImmediatePropagation();
		window.addEventListener("focusout", swallow, true);
		await act(async () => button.click());
		window.removeEventListener("focusout", swallow, true);
		expect(screen.getAllByText("dismiss")).toHaveLength(1);
		expect(animation.playState).toBe("running");
	});
});

describe("StrictMode", () => {
	afterEach(() => vi.restoreAllMocks());

	it("Shake waits for the trigger to change", () => {
		const animate = vi.spyOn(Element.prototype, "animate");
		const ui = (trigger: number, intensity: number) => (
			<StrictMode>
				<Shake trigger={trigger} intensity={intensity}>
					x
				</Shake>
			</StrictMode>
		);
		const { rerender } = render(ui(0, 6));
		rerender(ui(0, 9));
		expect(animate).not.toHaveBeenCalled();
		rerender(ui(1, 9));
		expect(animate).toHaveBeenCalled();
	});

	it("Parallax schedules a new frame after a cleanup", () => {
		const pending = new Map<number, FrameRequestCallback>();
		let id = 0;
		vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => {
			pending.set(++id, callback);
			return id;
		});
		vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((frame) => {
			pending.delete(frame);
		});
		render(
			<StrictMode>
				<Parallax>content</Parallax>
			</StrictMode>,
		);
		expect(pending.size).toBeGreaterThan(0);
	});
});
