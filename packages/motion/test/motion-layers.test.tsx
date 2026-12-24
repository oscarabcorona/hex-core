import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { FadeIn } from "../src/components/fade-in/fade-in.js";
import { RevealOnScroll } from "../src/components/reveal-on-scroll/reveal-on-scroll.js";
import { SlideIn } from "../src/components/slide-in/slide-in.js";
import { waapiDriver } from "../src/engine/driver.js";
import { Motion, type MotionComponentProps } from "../src/react/Motion.js";
import { MotionConfig } from "../src/react/MotionConfig.js";
import { fakeDriver } from "./fake-driver.js";

/** Render under a recording driver and return its calls. */
function setup(ui: ReactNode) {
	const { driver, calls } = fakeDriver();
	const wrap = (node: ReactNode) => <MotionConfig driver={driver}>{node}</MotionConfig>;
	const view = render(wrap(ui));
	return { calls, update: (node: ReactNode) => view.rerender(wrap(node)) };
}

const flush = () => act(async () => {});

describe("Motion gestures", () => {
	it("keeps the entrance animation in place while hovered", async () => {
		const { calls } = setup(
			<Motion.div
				data-testid="m"
				initial={{ opacity: 0, y: 8 }}
				animate={{ opacity: 1, y: 0 }}
				whileHover={{ y: -4 }}
			/>,
		);
		calls[0].finish();
		await flush();
		fireEvent.pointerEnter(screen.getByTestId("m"));
		expect(calls[0].state).toBe("finished");
		expect(calls[1].from).toEqual({});
		expect(calls[1].to).toEqual({ y: -4 });
		expect(screen.getByTestId("m").style.opacity).toBe("");
	});

	it("returns to rest without an animate prop, then removes the gesture", async () => {
		const { calls } = setup(<Motion.button data-testid="m" whileHover={{ y: -4 }} />);
		const el = screen.getByTestId("m");
		fireEvent.pointerEnter(el);
		fireEvent.pointerLeave(el);
		expect(calls[1].to).toEqual({ y: 0 });
		calls[1].finish();
		await flush();
		expect(calls.map((call) => call.state)).toEqual(["cancelled", "cancelled"]);
	});

	it.each(["pointerCancel", "pointerLeave", "pointerUp"] as const)("ends a press on %s", (end) => {
		const handler = vi.fn();
		const { calls } = setup(
			<Motion.button
				data-testid="m"
				animate={{ scale: 1 }}
				whileTap={{ scale: 0.5 }}
				onPointerCancel={handler}
				onPointerLeave={handler}
				onPointerUp={handler}
			/>,
		);
		const el = screen.getByTestId("m");
		fireEvent.pointerDown(el);
		expect(calls.at(-1)?.to).toEqual({ scale: 0.5 });
		fireEvent[end](el);
		expect(calls.at(-1)?.to).toEqual({ scale: 1 });
		expect(handler).toHaveBeenCalledOnce();
	});

	it("goes back to the hover state after a click", () => {
		const { calls } = setup(
			<Motion.div
				data-testid="m"
				animate={{ y: 0 }}
				whileHover={{ y: -20 }}
				whileTap={{ scale: 0.9 }}
			/>,
		);
		const el = screen.getByTestId("m");
		fireEvent.pointerEnter(el);
		fireEvent.pointerDown(el);
		expect(calls.at(-1)?.to).toEqual({ y: -20, scale: 0.9 });
		fireEvent.pointerUp(el);
		expect(calls.at(-1)?.to).toEqual({ y: -20, scale: 1 });
		fireEvent.pointerLeave(el);
		expect(calls.at(-1)?.to).toEqual({ y: 0, scale: 1 });
	});

	it("repeats the resting transform, which shares one CSS property", () => {
		const { calls } = setup(
			<Motion.div data-testid="m" animate={{ scale: 2 }} whileHover={{ y: -4 }} />,
		);
		fireEvent.pointerEnter(screen.getByTestId("m"));
		expect(calls[1].to).toEqual({ scale: 2, y: -4 });
	});
});

describe("Motion updates", () => {
	it("changes on top of the running animation, then drops the older one", async () => {
		const { calls, update } = setup(<Motion.div animate={{ x: 0 }} />);
		update(<Motion.div animate={{ x: 50 }} />);
		expect(calls[0].state).toBe("running");
		calls[1].finish();
		await flush();
		expect(calls[0].state).toBe("cancelled");
	});

	it("keeps one animation when a loop changes", () => {
		const loop = { duration: 400, iterations: Infinity };
		const { calls, update } = setup(<Motion.div animate={{ scale: 1.1 }} transition={loop} />);
		update(<Motion.div animate={{ scale: 1.6 }} transition={loop} />);
		update(<Motion.div animate={{ scale: 1.1 }} transition={loop} />);
		expect(calls.map((call) => call.state)).toEqual(["cancelled", "cancelled", "running"]);
	});

	it("loops from the element's own opacity, not the hidden initial one", () => {
		const loop = { iterations: Infinity };
		const ui = (opacity: number) => (
			<Motion.div data-testid="m" initial={{ opacity: 0 }} animate={{ opacity }} transition={loop} />
		);
		const { update } = setup(ui(1));
		expect(screen.getByTestId("m").style.opacity).toBe("0");
		update(ui(0.5));
		expect(screen.getByTestId("m").style.opacity).toBe("");
	});

	it("keeps one gesture animation when gestures loop", () => {
		const { calls } = setup(
			<Motion.div
				data-testid="m"
				whileHover={{ y: -4 }}
				whileTap={{ scale: 0.9 }}
				transition={{ iterations: Infinity }}
			/>,
		);
		const el = screen.getByTestId("m");
		fireEvent.pointerEnter(el);
		fireEvent.pointerDown(el);
		fireEvent.pointerUp(el);
		expect(calls.map((call) => call.state)).toEqual(["cancelled", "cancelled", "running"]);
	});

	it("animates a change of filter only", () => {
		const { calls, update } = setup(<Motion.div animate={{ filter: "blur(0px)" }} />);
		update(<Motion.div animate={{ filter: "blur(6px)" }} />);
		expect(calls[1]?.to).toEqual({ filter: "blur(6px)" });
	});

	it("uses the transition of the variant", () => {
		const { calls } = setup(
			<Motion.div
				variants={{ on: { opacity: 1, transition: { duration: 1500 } } }}
				initial={{ opacity: 0 }}
				animate="on"
				transition={{ duration: 50 }}
			/>,
		);
		expect(calls[0].transition.duration).toBe(1500);
		expect(calls[0].to).toEqual({ opacity: 1 });
	});

	it("plays the entrance from its start under StrictMode", () => {
		// StrictMode only repeats effects when it wraps the whole tree.
		const { driver, calls } = fakeDriver();
		render(
			<StrictMode>
				<MotionConfig driver={driver}>
					<SlideIn fade={false}>x</SlideIn>
				</MotionConfig>
			</StrictMode>,
		);
		const live = calls.filter((call) => call.state !== "cancelled");
		expect(live.map((call) => call.from)).toEqual([{ y: 24 }]);
	});

	it("keeps the hidden state below the reveal, so it slides from there", () => {
		let reveal = () => {};
		vi.stubGlobal(
			"IntersectionObserver",
			class {
				constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
					reveal = () => callback([{ isIntersecting: true }]);
				}
				observe() {}
				disconnect() {}
			},
		);
		const { calls } = setup(<RevealOnScroll>x</RevealOnScroll>);
		act(() => reveal());
		vi.unstubAllGlobals();
		expect(calls[1].to).toEqual({ opacity: 1, y: 0 });
		expect(calls[0].state).toBe("running");
	});
});

describe("Motion defaults and types", () => {
	it("falls back to MotionConfig.defaults for unset wrapper props", () => {
		const { driver, calls } = fakeDriver();
		render(
			<MotionConfig driver={driver} defaults={{ duration: 900, easing: "linear" }}>
				<FadeIn>x</FadeIn>
			</MotionConfig>,
		);
		expect(calls[0].transition).toEqual({ duration: 900, easing: "linear" });
	});

	it("handles the rejection of a cancelled animation", async () => {
		const unhandled = vi.fn();
		process.on("unhandledRejection", unhandled);
		const element = document.createElement("div");
		const rejected = Promise.reject(new Error("AbortError"));
		vi.spyOn(element, "animate").mockImplementation(() => {
			const animation = new Animation();
			Object.defineProperty(animation, "finished", { value: rejected });
			return animation;
		});
		waapiDriver.animate(element, {}, { opacity: 1 }, {});
		await new Promise((resolve) => setTimeout(resolve, 10));
		process.off("unhandledRejection", unhandled);
		expect(unhandled).not.toHaveBeenCalled();
	});

	// Checked by tsc, not at run time.
	it("accepts the attributes of the tag", () => {
		expectTypeOf<{ href: string }>().toExtend<MotionComponentProps<"a">>();
		expectTypeOf<{ type: "submit"; disabled: true }>().toExtend<MotionComponentProps<"button">>();
		expectTypeOf<{ src: string; alt: string }>().toExtend<MotionComponentProps<"img">>();
		render(<Motion.a href="/x">link</Motion.a>);
		expect(screen.getByRole("link").getAttribute("href")).toBe("/x");
	});
});
