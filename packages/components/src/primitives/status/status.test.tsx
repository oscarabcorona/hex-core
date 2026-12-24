import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Status } from "./status.js";

describe("Status", () => {
	it.each([
		["online", "Online"],
		["away", "Away"],
		["busy", "Busy"],
		["offline", "Offline"],
	] as const)("names the %s state in visible text", (status, text) => {
		render(<Status status={status} />);
		const label = screen.getByText(text);
		expect(label).not.toHaveClass("sr-only");
		expect(label.previousElementSibling).toHaveAttribute("aria-hidden", "true");
	});

	it("replaces the default label", () => {
		render(<Status status="busy">API: down</Status>);
		expect(screen.getByText("API: down")).toBeInTheDocument();
		expect(screen.queryByText("Busy")).not.toBeInTheDocument();
	});

	it("does not announce itself as a live region", () => {
		render(<Status status="online" />);
		expect(screen.queryByRole("status")).not.toBeInTheDocument();
	});

	it("passes the ref and merges classes", () => {
		const ref = React.createRef<HTMLSpanElement>();
		render(<Status ref={ref} status="online" className="text-lg" />);
		expect(ref.current).toHaveClass("text-lg");
		expect(ref.current).not.toHaveClass("text-sm");
	});

	it.each(["online", "busy"] as const)("draws the %s dot in forced colors", (status) => {
		const { container } = render(<Status status={status} />);
		expect(container.querySelector("[aria-hidden]")).toHaveClass("forced-colors:bg-[CanvasText]");
	});
});
