import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MessageList } from "./message-list.js";

/** Every observer the list created, so a test can report a size change. */
let observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
	readonly targets = new Set<Element>();
	constructor(readonly callback: ResizeObserverCallback) {
		observers.push(this);
	}
	observe(target: Element) {
		this.targets.add(target);
	}
	unobserve(target: Element) {
		this.targets.delete(target);
	}
	disconnect() {
		this.targets.clear();
	}
}

/** Gives the list a layout: the test DOM has none. */
function layOut(list: HTMLElement, clientHeight: number, scrollHeight: number) {
	let top = 0;
	let height = scrollHeight;
	Object.defineProperties(list, {
		clientHeight: { get: () => clientHeight },
		scrollHeight: { get: () => height },
		scrollTop: {
			get: () => top,
			set: (next: number) => {
				top = Math.max(0, Math.min(next, height - clientHeight));
			},
		},
	});
	return {
		grow: (by: number) => {
			height += by;
		},
		scrollTo: (next: number) => {
			list.scrollTop = next;
			fireEvent.scroll(list);
		},
		distance: () => height - clientHeight - top,
	};
}

beforeEach(() => {
	observers = [];
	vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function setup(autoScroll = true) {
	const view = render(<MessageList autoScroll={autoScroll}>one</MessageList>);
	const layout = layOut(screen.getByRole("log"), 400, 2000);
	let count = 0;
	const append = (by: number) => {
		layout.grow(by);
		view.rerender(<MessageList autoScroll={autoScroll}>{`token ${count++}`}</MessageList>);
	};
	append(0);
	return { ...layout, append, view };
}

describe("MessageList", () => {
	it("is a named live log whose default announcements include changed text", () => {
		render(<MessageList>Hi</MessageList>);
		const list = screen.getByRole("log", { name: "Messages" });
		expect(list).toHaveAttribute("aria-live", "polite");
		expect(list).not.toHaveAttribute("aria-relevant");
	});

	it("can be reached with the keyboard, and props replace the defaults", async () => {
		const user = userEvent.setup();
		const { rerender } = render(<MessageList>Hi</MessageList>);
		await user.tab();
		expect(screen.getByRole("log")).toHaveFocus();
		rerender(
			<MessageList tabIndex={-1} aria-label="Support chat" aria-relevant="all">
				Hi
			</MessageList>,
		);
		const list = screen.getByRole("log", { name: "Support chat" });
		expect(list).toHaveAttribute("tabindex", "-1");
		expect(list).toHaveAttribute("aria-relevant", "all");
	});

	it("follows new content", () => {
		const list = setup();
		expect(list.distance()).toBe(0);
		list.append(120);
		expect(list.distance()).toBe(0);
	});

	it("stays where it is with autoScroll off", () => {
		const list = setup(false);
		list.append(120);
		expect(list.distance()).toBe(1720);
	});

	it("stops following after a small scroll up, and starts again near the bottom", () => {
		const list = setup();
		list.scrollTo(1540);
		list.append(20);
		expect(list.distance()).toBe(80);
		list.scrollTo(1590);
		list.append(20);
		expect(list.distance()).toBe(0);
	});

	it("keeps following when the content shrinks", () => {
		const list = setup();
		list.grow(-300);
		list.scrollTo(1300);
		list.append(50);
		expect(list.distance()).toBe(0);
	});

	it("follows content that grows on its own, but not after a scroll up", () => {
		const { container } = render(
			<MessageList>
				<p>one</p>
			</MessageList>,
		);
		const layout = layOut(screen.getByRole("log"), 400, 2000);
		const message = container.querySelector("p");
		const observer = observers.find((o) => message && o.targets.has(message));
		if (!observer) throw new Error("The message is not observed");
		const resize = () => act(() => observer.callback([], observer));

		layout.grow(380);
		resize();
		expect(layout.distance()).toBe(0);

		layout.scrollTo(1900);
		layout.grow(380);
		resize();
		expect(layout.distance()).toBe(460);
	});

	it("observes messages added later and lets go of everything on unmount", async () => {
		const { rerender, unmount } = render(
			<MessageList>
				<p key="1">one</p>
			</MessageList>,
		);
		rerender(
			<MessageList>
				<p key="2">two</p>
			</MessageList>,
		);
		const added = screen.getByText("two");
		await vi.waitFor(() => expect(observers.some((o) => o.targets.has(added))).toBe(true));
		expect(observers.flatMap((o) => [...o.targets])).toHaveLength(2);
		unmount();
		expect(observers.flatMap((o) => [...o.targets])).toHaveLength(0);
	});

	it("works where ResizeObserver does not exist", () => {
		vi.stubGlobal("ResizeObserver", undefined);
		render(<MessageList>Hi</MessageList>);
		expect(screen.getByRole("log")).toHaveTextContent("Hi");
	});

	it("still calls onScroll", () => {
		const onScroll = vi.fn();
		render(<MessageList onScroll={onScroll}>Hi</MessageList>);
		fireEvent.scroll(screen.getByRole("log"));
		expect(onScroll).toHaveBeenCalledTimes(1);
	});
});
