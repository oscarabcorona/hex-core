import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TableOfContents, type TableOfContentsItem } from "./table-of-contents.js";

const items: TableOfContentsItem[] = [
	{ id: "install", title: "Install", level: 2 },
	{ id: "needs", title: "Requirements", level: 3 },
	{ id: "deploy", title: "Deploy", level: 2 },
];

/** Place headings at fixed offsets from the top of the page. */
let tops: Record<string, number> = {};

beforeEach(() => {
	tops = { install: 0, needs: 500, deploy: 1000 };
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
		callback(0);
		return 0;
	});
	vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
		this: HTMLElement,
	) {
		return new DOMRect(0, (tops[this.id] ?? 0) - window.scrollY, 100, 20);
	});
	vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/**
 * Scroll the window to a position.
 */
function scrollWindow(top: number) {
	vi.stubGlobal("scrollY", top);
	act(() => {
		window.dispatchEvent(new Event("scroll"));
	});
}

/**
 * Set the height of all scrollable content.
 */
function mockScrollHeight(height: number) {
	const owner = Object.hasOwn(HTMLElement.prototype, "scrollHeight")
		? HTMLElement.prototype
		: Element.prototype;
	vi.spyOn(owner, "scrollHeight", "get").mockReturnValue(height);
}

const headings = items.map((item) => (
	<h2 key={item.id} id={item.id}>
		{item.title} section
	</h2>
));
const link = (name: string) => screen.getByRole("link", { name });

describe("TableOfContents", () => {
	it("lists given headings in a named landmark, nested by level", () => {
		render(<TableOfContents items={items} />);
		expect(screen.getByRole("navigation", { name: "On this page" })).toBeInTheDocument();
		expect(link("Install")).toHaveAttribute("href", "#install");
		const parent = link("Install").closest("li");
		if (!parent) throw new Error("Install is not in a list item");
		expect(within(parent).getByRole("link", { name: "Requirements" })).toBeInTheDocument();
		expect(within(parent).queryByRole("link", { name: "Deploy" })).not.toBeInTheDocument();
	});

	it("marks the section being read and reports it", () => {
		mockScrollHeight(5000);
		const onActiveChange = vi.fn();
		render(
			<>
				{headings}
				<TableOfContents items={items} offset={50} onActiveChange={onActiveChange} />
			</>,
		);
		expect(link("Install")).toHaveAttribute("aria-current", "location");
		scrollWindow(460);
		expect(link("Requirements")).toHaveAttribute("aria-current", "location");
		expect(link("Install")).not.toHaveAttribute("aria-current");
		expect(onActiveChange.mock.calls).toEqual([["install"], ["needs"]]);
	});

	it("marks the last section at the end, even if it can't reach the top", () => {
		mockScrollHeight(1100);
		render(
			<>
				{headings}
				<TableOfContents items={items} offset={0} />
			</>,
		);
		scrollWindow(500);
		expect(link("Deploy")).toHaveAttribute("aria-current", "location");
	});

	it("follows a scrolling container", () => {
		mockScrollHeight(5000);
		/**
		 * Page around the component under test.
		 * @returns The test tree.
		 */
		function Page() {
			const ref = React.useRef<HTMLDivElement>(null);
			return (
				<>
					<div ref={ref} data-testid="scroller">
						{headings}
					</div>
					<TableOfContents items={items} scrollContainer={ref} offset={0} />
				</>
			);
		}
		render(<Page />);
		tops = { install: -900, needs: -400, deploy: 100 };
		fireEvent.scroll(screen.getByTestId("scroller"));
		expect(link("Requirements")).toHaveAttribute("aria-current", "location");
	});

	it("finds headings in a container, adds missing ids, and follows changes", async () => {
		/**
		 * Page around the component under test.
		 * @returns The test tree.
		 */
		function Page({ extra = false }: { extra?: boolean }) {
			const ref = React.useRef<HTMLDivElement>(null);
			return (
				<>
					<TableOfContents container={ref} />
					<div ref={ref}>
						<h1>Title</h1>
						<h2>Getting started!</h2>
						<h2>Getting started!</h2>
						<h3 id="own">Own id</h3>
						{extra && <h2>Later</h2>}
					</div>
				</>
			);
		}
		const { rerender } = render(<Page />);
		expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
			"#getting-started",
			"#getting-started-2",
			"#own",
		]);
		expect(document.getElementById("getting-started")?.tagName).toBe("H2");
		rerender(<Page extra />);
		await waitFor(() => expect(link("Later")).toHaveAttribute("href", "#later"));
	});

	it("renders nothing without headings", () => {
		const { container } = render(<TableOfContents items={[]} />);
		expect(container).toBeEmptyDOMElement();
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLElement>();
		render(<TableOfContents items={items} ref={ref} className="extra" label="Contents" />);
		expect(ref.current).toBe(screen.getByRole("navigation", { name: "Contents" }));
		expect(ref.current).toHaveClass("extra");
	});
});
