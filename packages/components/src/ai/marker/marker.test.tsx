import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Marker } from "./marker.js";

describe("Marker", () => {
	it("renders its text on the server", () => {
		expect(renderToString(<Marker>Context compacted</Marker>)).toContain("Context compacted");
	});

	it("wraps a date in a time element", () => {
		render(<Marker dateTime="2026-03-14">Saturday</Marker>);
		const time = screen.getByText("Saturday");
		expect(time.tagName).toBe("TIME");
		expect(time).toHaveAttribute("datetime", "2026-03-14");
	});

	it("has no icon and no prefix when neutral", () => {
		const { container } = render(<Marker>Today</Marker>);
		expect(container.querySelector("svg")).toBeNull();
		expect(container).toHaveTextContent(/^Today$/);
	});

	it.each([
		["info", "Info: x"],
		["success", "Success: x"],
		["warning", "Warning: x"],
		["error", "Error: x"],
	] as const)("says the %s tone in words and hides its icon", (tone, text) => {
		const { container } = render(<Marker tone={tone}>x</Marker>);
		expect(container).toHaveTextContent(text);
		expect(container.querySelector("svg")?.closest("[aria-hidden='true']")).not.toBeNull();
	});

	it("says the tone in another language", () => {
		const { container } = render(
			<Marker tone="warning" labels={{ warning: "Aviso" }}>
				x
			</Marker>,
		);
		expect(container).toHaveTextContent("Aviso: x");
	});

	it("replaces or removes the icon", () => {
		const { container, rerender } = render(
			<Marker tone="info" icon={<i data-testid="mine" />}>
				x
			</Marker>,
		);
		expect(screen.getByTestId("mine")).toBeInTheDocument();
		expect(container.querySelector("svg")).toBeNull();
		rerender(
			<Marker tone="info" icon={null}>
				x
			</Marker>,
		);
		expect(container.querySelector("[aria-hidden]")).toBeNull();
	});

	it("forwards ref, className and attributes", () => {
		const ref = createRef<HTMLDivElement>();
		render(
			<Marker ref={ref} className="mine" role="status">
				Saved
			</Marker>,
		);
		expect(screen.getByRole("status")).toBe(ref.current);
		expect(ref.current).toHaveClass("mine");
	});
});
