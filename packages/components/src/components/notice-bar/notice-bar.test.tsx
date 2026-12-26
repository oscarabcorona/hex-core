import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NoticeBar } from "./notice-bar.js";

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/** A running transition, which the test DOM can't read from the classes. */
const MOVING: React.CSSProperties = { transitionProperty: "opacity", transitionDuration: "0.2s, 0.1s" };

/**
 * Record every text the status region gets.
 * @returns The texts, without the empty ones
 */
function recordAnnouncements(): string[] {
	const texts: string[] = [];
	const region = screen.getByRole("status");
	new MutationObserver(() => {
		if (region.textContent) texts.push(region.textContent);
	}).observe(region, { childList: true, characterData: true, subtree: true });
	return texts;
}

describe("NoticeBar", () => {
	it("is a named region with the tone, the text and the action", () => {
		render(
			<NoticeBar tone="error" aria-label="Payment" action={<button type="button">Update card</button>}>
				The payment failed.
			</NoticeBar>,
		);
		const bar = screen.getByRole("region", { name: "Payment" });
		expect(bar).toHaveTextContent("Error: The payment failed.");
		expect(bar).toContainElement(screen.getByRole("button", { name: "Update card" }));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("stays while open and goes when it is over", async () => {
		const { rerender } = render(<NoticeBar open={false}>Offline</NoticeBar>);
		expect(screen.queryByRole("region")).not.toBeInTheDocument();
		rerender(<NoticeBar open>Offline</NoticeBar>);
		expect(screen.getByRole("region")).toHaveTextContent("Offline");
		rerender(<NoticeBar open={false}>Offline</NoticeBar>);
		await vi.waitFor(() => expect(screen.queryByText("Offline")).not.toBeInTheDocument());
	});

	it("announces once, not at every render", async () => {
		const { rerender } = render(<NoticeBar open={false}>Ends in 9 s</NoticeBar>);
		const texts = recordAnnouncements();
		for (const seconds of [9, 8, 7]) {
			rerender(<NoticeBar open>Ends in {seconds} s</NoticeBar>);
			await act(async () => {});
		}
		expect(screen.getByRole("region")).toHaveTextContent("Ends in 7 s");
		expect(texts).toEqual(["Info: Ends in 9 s"]);
	});

	it("announces again when it gets more serious, or starts again", async () => {
		const { rerender } = render(<NoticeBar announcement="Not saved">x</NoticeBar>);
		expect(screen.getByRole("status")).toHaveTextContent("Info: Not saved");
		rerender(
			<NoticeBar tone="warning" labels={{ warning: "Atención" }} announcement="Not saved">
				x
			</NoticeBar>,
		);
		expect(screen.getByRole("status")).toHaveTextContent("Atención: Not saved");
		rerender(<NoticeBar open={false}>x</NoticeBar>);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		rerender(<NoticeBar open>x</NoticeBar>);
		expect(screen.getByRole("status")).toHaveTextContent("Info: x");
	});

	it("empties the announcement after a while, so the text is not found twice", () => {
		vi.useFakeTimers();
		render(<NoticeBar>Offline</NoticeBar>);
		act(() => vi.advanceTimersByTime(5000));
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
		expect(screen.getByRole("region")).toHaveTextContent("Offline");
	});

	it("keeps its last text while it goes away", () => {
		vi.useFakeTimers();
		const { container, rerender } = render(<NoticeBar style={MOVING} open>Offline</NoticeBar>);
		rerender(<NoticeBar style={MOVING} open={false}>{null}</NoticeBar>);
		expect(container.firstElementChild).toHaveAttribute("data-state", "closed");
		act(() => vi.advanceTimersByTime(150));
		expect(screen.getByText("Offline")).toBeInTheDocument();
		expect(screen.queryByRole("region")).not.toBeInTheDocument();
		act(() => vi.advanceTimersByTime(60));
		expect(screen.queryByText("Offline")).not.toBeInTheDocument();
	});

	it("comes back when the condition returns while it goes away", () => {
		vi.useFakeTimers();
		const { rerender } = render(<NoticeBar style={MOVING} open>Offline</NoticeBar>);
		rerender(<NoticeBar style={MOVING} open={false}>Offline</NoticeBar>);
		rerender(<NoticeBar style={MOVING} open>Offline again</NoticeBar>);
		act(() => vi.advanceTimersByTime(1000));
		expect(screen.getByRole("region")).toHaveTextContent("Offline again");
	});

	it("can be closed, and returns when the condition starts again or gets worse", async () => {
		const onClose = vi.fn();
		const props = { closable: true, onClose, children: "Trial ends" };
		const { rerender } = render(<NoticeBar {...props} />);
		const gone = () => vi.waitFor(() => expect(screen.queryByRole("region")).not.toBeInTheDocument());

		await userEvent.click(screen.getByRole("button", { name: "Close" }));
		expect(onClose).toHaveBeenCalledOnce();
		await gone();
		rerender(<NoticeBar {...props} />);
		expect(screen.queryByRole("region")).not.toBeInTheDocument();

		rerender(<NoticeBar {...props} tone="warning" />);
		expect(screen.getByRole("region")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Close" }));
		await gone();

		rerender(<NoticeBar {...props} tone="warning" open={false} />);
		rerender(<NoticeBar {...props} tone="warning" open />);
		expect(screen.getByRole("region")).toBeInTheDocument();
	});

	it("has no close button unless closable", () => {
		render(<NoticeBar>Offline</NoticeBar>);
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("gives focus back to where the user came from", async () => {
		render(
			<>
				<button type="button">Before</button>
				<NoticeBar closable>Trial ends</NoticeBar>
			</>,
		);
		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
	});

	it("keeps focus in place when there is nowhere to return to", () => {
		render(<NoticeBar closable>Trial ends</NoticeBar>);
		const close = screen.getByRole("button", { name: "Close" });
		act(() => close.focus());
		fireEvent.click(close);
		expect(screen.getByRole("status")).toHaveFocus();
	});

	it("replaces or drops the icon, and passes ref and className to the root", () => {
		const ref = React.createRef<HTMLDivElement>();
		const { container, rerender } = render(
			<NoticeBar ref={ref} className="custom" icon={<i data-testid="own" />}>
				x
			</NoticeBar>,
		);
		expect(screen.getByTestId("own")).toBeInTheDocument();
		expect(ref.current).toBe(container.firstElementChild);
		expect(ref.current).toHaveClass("custom", "sticky", "top-0", "motion-reduce:transition-none");
		rerender(<NoticeBar icon={null}>x</NoticeBar>);
		expect(container.querySelector("svg")).toBeNull();
	});

	it("renders on the server with its text", () => {
		const html = renderToString(<NoticeBar>Offline</NoticeBar>);
		expect(html).toContain("Offline");
	});
});

describe("published height", () => {
	/** Lets the test say that a bar was measured. */
	const measured = new Map<Element, () => void>();

	/**
	 * Report a height for a bar.
	 * @param label - Accessible name of the bar
	 * @param height - Its height in pixels
	 */
	function measure(label: string, height: number) {
		const root = screen.getByRole("region", { name: label }).closest("[data-side]");
		if (!root) throw new Error("no root");
		vi.spyOn(root, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, height));
		measured.get(root)?.();
	}

	const read = (side: string) => document.documentElement.style.getPropertyValue(`--notice-bar-${side}`);

	beforeEach(() => {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				constructor(readonly callback: () => void) {}
				observe = (element: Element) => measured.set(element, this.callback);
				disconnect = () => {};
			},
		);
	});

	it("stays inside a panel that scrolls by itself", () => {
		render(
			<div data-testid="panel" style={{ overflowY: "auto" }}>
				<div>
					<NoticeBar aria-label="inner">x</NoticeBar>
				</div>
			</div>,
		);
		measure("inner", 40);
		expect(read("top")).toBe("");
		expect(screen.getByTestId("panel").style.getPropertyValue("--notice-bar-top")).toBe("40px");
	});

	it("is set per side, follows the tallest bar and goes with the last one", () => {
		const { rerender } = render(
			<>
				<NoticeBar key="a" aria-label="a">a</NoticeBar>
				<NoticeBar key="b" aria-label="b">b</NoticeBar>
				<NoticeBar key="c" aria-label="c" side="bottom">c</NoticeBar>
				<NoticeBar key="d" aria-label="d" side="bottom" sticky={false}>d</NoticeBar>
			</>,
		);
		measure("a", 40);
		measure("b", 60.5);
		measure("c", 30);
		measure("d", 90);
		expect(read("top")).toBe("60.5px");
		expect(read("bottom")).toBe("30px");
		rerender(<NoticeBar key="a" aria-label="a">a</NoticeBar>);
		expect(read("top")).toBe("40px");
		expect(read("bottom")).toBe("");
		rerender(<></>);
		expect(read("top")).toBe("");
	});
});
