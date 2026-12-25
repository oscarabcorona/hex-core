import { act, render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { manualClock } from "../src/engine/clock.js";
import { tokenEasing } from "../src/engine/easing.js";
import type { Transition } from "../src/engine/keyframes.js";
import { MotionConfig } from "../src/react/MotionConfig.js";
import { useScroll } from "../src/react/useScroll.js";
import { transitionSchema } from "../src/schemas/transition.schema.js";
import { Clip } from "../src/timeline/Clip.js";
import { Scene } from "../src/timeline/Scene.js";
import { Timeline } from "../src/timeline/Timeline.js";
import { Track, useTrackName } from "../src/timeline/Track.js";
import { fakeDriver } from "./fake-driver.js";

const fade = { from: { opacity: 0 }, to: { opacity: 1 } };

describe("Scene", () => {
	it("starts clips from its own start and gives them its duration", () => {
		const { driver, calls } = fakeDriver();
		render(
			<MotionConfig clock={manualClock()} driver={driver} reducedMotion="never">
				<i id="a" />
				<i id="b" />
				<Timeline autoPlay duration={5000}>
					<Scene start={1000} duration={800}>
						<Clip target="#a" start={200} {...fade} />
						<Scene start={500} duration={300}>
							<Clip target="#b" {...fade} />
						</Scene>
					</Scene>
				</Timeline>
			</MotionConfig>,
		);
		const live = calls.filter((call) => call.state !== "cancelled");
		expect(live.map((call) => [call.element.id, call.transition.delay, call.transition.duration])).toEqual([
			["a", 1200, 800],
			["b", 1500, 300],
		]);
	});
});

describe("Track", () => {
	it("names the closest track", () => {
		const names: (string | undefined)[] = [];
		const Probe = () => {
			names.push(useTrackName());
			return null;
		};
		render(
			<>
				<Probe />
				<Track name="opacity">
					<Probe />
					<Track name="position">
						<Probe />
					</Track>
				</Track>
			</>,
		);
		expect(names).toEqual([undefined, "opacity", "position"]);
	});
});

describe("useScroll", () => {
	afterEach(() => vi.restoreAllMocks());

	it("follows the window and stops after unmount", () => {
		const scrollY = vi.spyOn(window, "scrollY", "get").mockReturnValue(0);
		vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(window.innerHeight + 1000);
		const scrollTo = (y: number) => {
			scrollY.mockReturnValue(y);
			act(() => void window.dispatchEvent(new Event("scroll")));
		};
		const { result, unmount } = renderHook(() => useScroll());
		scrollTo(250);
		expect([result.current.scrollY.get(), result.current.scrollYProgress.get()]).toEqual([250, 0.25]);
		// Safari scrolls past the end when it bounces.
		scrollTo(1200);
		expect(result.current.scrollYProgress.get()).toBe(1);
		unmount();
		scrollTo(10);
		expect(result.current.scrollY.get()).toBe(1200);
	});
});

describe("Transition", () => {
	it("turns every easing name in its schema into a CSS easing", () => {
		const names = transitionSchema.props.find((prop) => prop.name === "easing")?.enumValues ?? [];
		expect(names.length).toBeGreaterThan(0);
		for (const easing of names) {
			const transition: Transition = { easing };
			expect(tokenEasing(transition.easing), easing).toMatch(/^(?:linear|cubic-bezier\(.+\))$/);
		}
	});
});
