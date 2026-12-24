import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OverflowList } from "./overflow-list.js";

const NAMES = ["Ana", "Ben", "Chloe", "Dev"];
const ITEM = 50;
const BUTTON = 30;

/** Row width the mocked layout reports. */
let rowWidth = 0;
let observers: Array<{ callback: (entries: ResizeObserverEntry[]) => void; targets: Set<Element> }> = [];

const resize = (width: number) => {
	rowWidth = width;
	act(() => {
		for (const { callback, targets } of observers) if (targets.size > 0) callback([]);
	});
};

beforeEach(() => {
	observers = [];
	vi.stubGlobal(
		"ResizeObserver",
		vi.fn(function (callback: (entries: ResizeObserverEntry[]) => void) {
			const targets = new Set<Element>();
			observers.push({ callback, targets });
			return {
				observe: (target: Element) => targets.add(target),
				unobserve: (target: Element) => targets.delete(target),
				disconnect: () => targets.clear(),
			};
		}),
	);
	vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
		this: Element,
	) {
		const width = this.tagName === "LI" ? ITEM : this.tagName === "SPAN" ? BUTTON : rowWidth;
		return new DOMRect(0, 0, width, 20);
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const row = (
	<OverflowList aria-label="People" className="custom">
		{NAMES.map((name) => (
			<button key={name} type="button">
				{name}
			</button>
		))}
	</OverflowList>
);
// Names of the items that fit. The mocked layout has no CSS, so read the state.
const shown = () =>
	[...screen.getByRole("list", { name: "People" }).children]
		.filter((item) => !item.hasAttribute("data-overflowing"))
		.map((item) => item.textContent);

describe("OverflowList", () => {
	it("shows every item and no button when all fit", () => {
		rowWidth = 200;
		render(row);
		expect(shown()).toEqual(NAMES);
		expect(screen.queryByRole("button", { name: /more/ })).toBeNull();
	});

	it("hides what does not fit and follows the row's width both ways", () => {
		rowWidth = 200;
		render(row);
		resize(140);
		expect(shown()).toEqual(["Ana", "Ben"]);
		expect(screen.getByRole("button", { name: "+2 more" })).toHaveTextContent("+2");
		resize(20);
		expect(shown()).toEqual([]);
		resize(200);
		expect(shown()).toEqual(NAMES);
	});

	it("does not count the row's padding and border as space", () => {
		rowWidth = 200;
		const sheet = document.createElement("style");
		sheet.textContent = ".custom { padding: 0 8px; border: 1px solid; }";
		document.head.append(sheet);
		render(row);
		sheet.remove();
		expect(shown()).toEqual(["Ana", "Ben", "Chloe"]);
	});

	it("keeps the last result while the row has no width", () => {
		rowWidth = 140;
		render(row);
		resize(0);
		expect(shown()).toEqual(["Ana", "Ben"]);
	});

	it("settles after one measurement instead of looping", () => {
		rowWidth = 140;
		const onRender = vi.fn();
		render(
			<React.Profiler id="list" onRender={onRender}>
				{row}
			</React.Profiler>,
		);
		// React may render once more before it learns that the state did not change.
		resize(140);
		const before = onRender.mock.calls.length;
		for (const width of [141, 142, 143, 144]) resize(width);
		expect(onRender.mock.calls.length).toBe(before);
	});

	it("opens the hidden items, closes after a choice and returns focus", async () => {
		rowWidth = 140;
		const onClick = vi.fn();
		render(
			<OverflowList aria-label="People">
				{NAMES.map((name) => (
					<button key={name} type="button" onClick={() => onClick(name)}>
						{name}
					</button>
				))}
			</OverflowList>,
		);
		const more = screen.getByRole("button", { name: "+2 more" });
		more.focus();
		await userEvent.keyboard("{Enter}");
		const panel = screen.getByRole("dialog", { name: "+2 more" });
		expect(within(panel).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
			"Chloe",
			"Dev",
		]);
		await userEvent.click(within(panel).getByRole("button", { name: "Dev" }));
		expect(onClick.mock.calls).toEqual([["Dev"]]);
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(more).toHaveFocus();
	});

	it("stays open after a choice when closeOnSelect is off", async () => {
		rowWidth = 140;
		render(
			<OverflowList closeOnSelect={false} overflowLabel={(count) => `+${count} people`}>
				{NAMES.map((name) => (
					<button key={name} type="button">
						{name}
					</button>
				))}
			</OverflowList>,
		);
		await userEvent.click(screen.getByRole("button", { name: "+2 people" }));
		const panel = screen.getByRole("dialog");
		await userEvent.click(within(panel).getByRole("button", { name: "Dev" }));
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("measures again when the items change and stops observing on unmount", () => {
		rowWidth = 140;
		const { rerender, unmount } = render(row);
		rerender(
			<OverflowList aria-label="People">
				<span key="a">Ana</span>
				<span key="z">Zoe</span>
			</OverflowList>,
		);
		expect(shown()).toEqual(["Ana", "Zoe"]);
		expect(observers.filter(({ targets }) => targets.size > 0)).toHaveLength(1);
		unmount();
		expect(observers.every(({ targets }) => targets.size === 0)).toBe(true);
	});

	it("renders every item on the server", () => {
		const html = renderToString(row);
		for (const name of NAMES) expect(html).toContain(name);
		expect(html).not.toContain("data-overflowing");
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<OverflowList ref={ref} className="custom">
				<span>Ana</span>
			</OverflowList>,
		);
		expect(ref.current).toHaveClass("custom");
	});
});

describe("menu state", () => {
	it("does not reopen by itself after everything fit for a while", async () => {
		rowWidth = 140;
		render(row);
		await userEvent.click(screen.getByRole("button", { name: "+2 more" }));
		expect(screen.getByRole("button", { name: "+2 more", hidden: true })).toHaveAttribute(
			"aria-expanded",
			"true",
		);
		resize(200);
		resize(140);
		expect(screen.getByRole("button", { name: "+2 more" })).toHaveAttribute("aria-expanded", "false");
	});
});

describe("right to left", () => {
	it("keeps the plus sign before the number", () => {
		rowWidth = 140;
		render(<div dir="rtl">{row}</div>);
		const count = screen.getByRole("button", { name: "+2 more" }).querySelector("bdi");
		expect(count).toHaveTextContent("+2");
		expect(count).toHaveAttribute("dir", "ltr");
	});
});
