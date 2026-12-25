import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { manualClock } from "../src/engine/clock.js";
import { MotionConfig } from "../src/react/MotionConfig.js";
import { Clip } from "../src/timeline/Clip.js";
import { useTimeline, type TimelineContextValue } from "../src/timeline/context.js";
import { Timeline } from "../src/timeline/Timeline.js";
import { fakeDriver } from "./fake-driver.js";

const fade = { from: { opacity: 0 }, to: { opacity: 1 } };

/** Mount a playing timeline on a manual clock and expose its controls. */
function setup(props: { duration: number; loop?: boolean }, clips: ReactNode) {
	const clock = manualClock();
	const { driver, calls } = fakeDriver();
	const controls: TimelineContextValue[] = [];
	const Probe = () => {
		controls.push(useTimeline());
		return null;
	};
	const ui = (children: ReactNode) => (
		<MotionConfig clock={clock} driver={driver} reducedMotion="never">
			<i id="a" />
			<i id="b" />
			<Timeline autoPlay {...props}>
				<Probe />
				{children}
			</Timeline>
		</MotionConfig>
	);
	const view = render(ui(clips));
	const timeline = () => controls[controls.length - 1];
	return {
		calls,
		timeline,
		live: () => calls.filter((call) => call.state !== "cancelled"),
		advance: (ms: number) => act(() => clock.advance(ms)),
		update: (children: ReactNode) => view.rerender(ui(children)),
	};
}

describe("Timeline playback", () => {
	it("delays a clip until its start", () => {
		const { live, timeline } = setup({ duration: 2000 }, <Clip target="#b" start={1000} duration={400} {...fade} />);
		expect(live()[0].transition.delay).toBe(1000);
		act(() => timeline().seek(300));
		expect(live()[0].transition.delay).toBe(700);
		act(() => timeline().seek(1100));
		expect(live()[0].transition.delay).toBe(-100);
	});

	it("does not let a later clip cover an earlier one on the same target", () => {
		const { live } = setup(
			{ duration: 2000 },
			<>
				<Clip target="#a" start={1000} duration={400} from={{ opacity: 1 }} to={{ opacity: 0 }} />
				<Clip target="#a" duration={400} {...fade} />
			</>,
		);
		expect(live().map((call) => [call.transition.delay, call.transition.fill])).toEqual([
			[0, "both"],
			[1000, "forwards"],
		]);
	});

	it("keeps a finished clip at its end after pause and play", () => {
		const { live, timeline, advance } = setup({ duration: 3000 }, <Clip target="#a" duration={300} {...fade} />);
		advance(700);
		act(() => timeline().pause());
		act(() => timeline().play());
		expect(live().map((call) => call.from)).toEqual([{ opacity: 1 }]);
	});

	it("goes on from the seek position while playing", () => {
		const { timeline, advance } = setup({ duration: 3000 }, <Clip target="#a" duration={300} {...fade} />);
		advance(700);
		act(() => timeline().seek(100));
		advance(100);
		expect(timeline().t).toBe(200);
	});

	it("issues each clip once per loop", () => {
		const { calls, timeline, advance } = setup(
			{ duration: 300, loop: true },
			<Clip target="#a" duration={300} {...fade} />,
		);
		for (let i = 0; i < 10; i++) advance(50);
		expect(calls).toHaveLength(2);
		expect(timeline().t).toBe(200);
	});

	it("replays from the start when it has ended", () => {
		const { timeline, advance } = setup({ duration: 200 }, <Clip target="#a" {...fade} />);
		advance(250);
		expect(timeline()).toMatchObject({ t: 200, isPlaying: false });
		act(() => timeline().play());
		advance(80);
		expect(timeline()).toMatchObject({ t: 80, isPlaying: true });
	});

	it("plays a clip that is added later", () => {
		const { live, advance, update } = setup({ duration: 1000 }, null);
		advance(100);
		update(<Clip target="#a" start={50} duration={400} {...fade} />);
		expect(live().map((call) => call.transition.delay)).toEqual([-50]);
	});
});
