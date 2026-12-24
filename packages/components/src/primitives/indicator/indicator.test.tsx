import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Indicator } from "./indicator.js";

describe("Indicator", () => {
	it("shows the count and describes it in text", () => {
		render(<Indicator count={3} label="3 unread messages"><button type="button">Inbox</button></Indicator>);
		expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument();
		expect(screen.getByText("3").closest("[aria-hidden='true']")).not.toBeNull();
		expect(screen.getByText("3 unread messages").closest("[aria-hidden]")).toBeNull();
	});

	it("caps the count only above the maximum", () => {
		const { rerender } = render(<Indicator count={99} label="n">x</Indicator>);
		expect(screen.getByText("99")).toBeInTheDocument();
		rerender(<Indicator count={100} label="n">x</Indicator>);
		expect(screen.getByText("99+")).toBeInTheDocument();
		rerender(<Indicator count={10} max={9} label="n">x</Indicator>);
		expect(screen.getByText("9+")).toBeInTheDocument();
	});

	it("hides mark and label at zero unless asked to show it", () => {
		const { rerender } = render(<Indicator count={0} label="No messages">Inbox</Indicator>);
		expect(screen.queryByText("No messages")).not.toBeInTheDocument();
		expect(screen.getByText("Inbox")).toBeInTheDocument();
		rerender(<Indicator count={0} showZero label="No messages">Inbox</Indicator>);
		expect(screen.getByText("No messages")).toBeInTheDocument();
		expect(screen.getByText("0")).toBeInTheDocument();
	});

	it("shows a dot with a label when there is no count", () => {
		render(<Indicator label="New" data-testid="root">Item</Indicator>);
		expect(screen.getByText("New")).toBeInTheDocument();
		expect(screen.getByTestId("root").querySelector("[aria-hidden='true']")).toHaveTextContent("");
	});

	it("pulses only while processing, and not with reduced motion", () => {
		const { container, rerender } = render(<Indicator label="Idle">x</Indicator>);
		expect(container.querySelector("[data-processing]")).toBeNull();
		rerender(<Indicator processing label="Running">x</Indicator>);
		expect(container.querySelector("[data-processing]")).toHaveClass("motion-reduce:hidden");
	});

	it("passes the ref and class name", () => {
		const ref = React.createRef<HTMLSpanElement>();
		render(<Indicator ref={ref} label="New" className="m-2">x</Indicator>);
		expect(ref.current).toHaveClass("m-2");
	});

	it("draws the dot in forced colors, but not over a count", () => {
		const { container, rerender } = render(<Indicator label="New">x</Indicator>);
		expect(container.querySelector("[class*='CanvasText']")).toBeInTheDocument();
		rerender(<Indicator count={3} label="New">x</Indicator>);
		expect(container.querySelector("[class*='CanvasText']")).toBeNull();
	});
});
