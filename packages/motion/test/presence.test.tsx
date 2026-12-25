import { act, render } from "@testing-library/react";
import { createRef, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PageTransition } from "../src/components/page-transition/page-transition.js";
import { Motion } from "../src/react/Motion.js";
import { MotionConfig } from "../src/react/MotionConfig.js";
import { Presence } from "../src/react/Presence.js";
import { fakeDriver } from "./fake-driver.js";

/** Render under a recording driver and return the parts the tests read. */
function setup(ui: ReactNode) {
	const { driver, calls } = fakeDriver();
	const wrap = (node: ReactNode) => <MotionConfig driver={driver}>{node}</MotionConfig>;
	const view = render(wrap(ui));
	return {
		text: () => view.container.textContent,
		update: (node: ReactNode) => view.rerender(wrap(node)),
		exits: () => calls.filter((call) => call.to.opacity === 0),
		unmount: view.unmount,
	};
}

const items = (ids: string[]) => (
	<Presence>
		{ids.map((id) => (
			<Motion.div key={id} exit={{ opacity: 0 }}>
				{id}
			</Motion.div>
		))}
	</Presence>
);

const flush = () => act(async () => {});

describe("Presence exits", () => {
	it("finishes an exit after the parent re-renders", async () => {
		const page = (key: string, body: string) => <PageTransition pageKey={key}>{body}</PageTransition>;
		const { text, update, exits } = setup(page("a", "a0 "));
		update(page("b", "b0"));
		update(page("b", "b1"));
		expect(text()).toBe("a0 b1");
		expect(exits()).toHaveLength(1);
		exits()[0].finish();
		await flush();
		expect(text()).toBe("b1");
	});

	it("removes each leaver when a second one follows", async () => {
		const { text, update, exits } = setup(items(["1", "2", "3"]));
		update(items(["1", "2"]));
		update(items(["1"]));
		expect(text()).toBe("123");
		for (const exit of exits()) exit.finish();
		await flush();
		expect(text()).toBe("1");
	});

	it("keeps a leaver in its place", () => {
		const { text, update } = setup(items(["1", "2", "3", "4"]));
		update(items(["1", "4"]));
		expect(text()).toBe("1234");
		update(items(["4", "1", "5"]));
		expect(text()).toBe("41235");
	});

	it("cancels the exit when the key comes back", async () => {
		const { text, update, exits } = setup(items(["1"]));
		update(items([]));
		update(items(["1"]));
		expect(exits()[0].state).toBe("cancelled");
		await flush();
		expect(text()).toBe("1");
	});

	it("cancels exits on unmount", () => {
		const { update, exits, unmount } = setup(items(["1"]));
		update(items([]));
		unmount();
		expect(exits()[0].state).toBe("cancelled");
	});

	it("removes a leaver that never exposes its element", () => {
		vi.useFakeTimers();
		const Panel = (_props: { exit?: object }) => <p>panel</p>;
		const { text, update } = setup(<Presence><Panel key="p" exit={{ opacity: 0 }} /></Presence>);
		update(<Presence>{null}</Presence>);
		expect(text()).toBe("panel");
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		vi.useRealTimers();
		expect(text()).toBe("");
	});

	it("keeps the child's own ref through the exit, without warnings", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const ref = createRef<HTMLDivElement>();
		const { update } = setup(
			<Presence>
				<Motion.div key="a" ref={ref} exit={{ opacity: 0 }} />
			</Presence>,
		);
		update(<Presence>{null}</Presence>);
		expect(ref.current).toBeInstanceOf(HTMLElement);
		expect(error).not.toHaveBeenCalled();
		error.mockRestore();
	});
});

describe("Presence children", () => {
	it("renders and exits a child without a key", async () => {
		const panel = (open: boolean) => (
			<Presence>{open && <Motion.div exit={{ opacity: 0 }}>hello</Motion.div>}</Presence>
		);
		const { text, update, exits } = setup(panel(true));
		expect(text()).toBe("hello");
		update(panel(false));
		expect(text()).toBe("hello");
		exits()[0].finish();
		await flush();
		expect(text()).toBe("");
	});
});
