import { render, screen } from "@testing-library/react";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VisuallyHidden } from "./visually-hidden.js";

describe("VisuallyHidden", () => {
	it("names a control through its hidden text", () => {
		render(
			<button type="button">
				<svg aria-hidden="true" />
				<VisuallyHidden>Delete invoice</VisuallyHidden>
			</button>,
		);
		expect(screen.getByRole("button", { name: "Delete invoice" })).toBeInTheDocument();
	});

	it("stays hidden on focus unless focusable is set", () => {
		const { rerender } = render(<VisuallyHidden>Text</VisuallyHidden>);
		expect(screen.getByText("Text")).toHaveClass("sr-only");
		expect(screen.getByText("Text")).not.toHaveClass("focus-within:not-sr-only");
		rerender(<VisuallyHidden focusable>Text</VisuallyHidden>);
		expect(screen.getByText("Text")).toHaveClass("sr-only", "focus-within:not-sr-only");
	});

	it("renders the chosen element and forwards ref, className and attributes", () => {
		const ref = React.createRef<HTMLElement>();
		render(
			<VisuallyHidden as="div" ref={ref} className="extra" id="note">
				<h2>Results</h2>
			</VisuallyHidden>,
		);
		expect(ref.current?.tagName).toBe("DIV");
		expect(ref.current).toHaveClass("extra");
		expect(ref.current).toHaveAttribute("id", "note");
	});

	it("renders on the server", () => {
		expect(renderToString(<VisuallyHidden>Hidden</VisuallyHidden>)).toContain("Hidden");
	});
});
