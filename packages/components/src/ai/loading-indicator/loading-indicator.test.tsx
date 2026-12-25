import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LoadingIndicator } from "./loading-indicator.js";

const VARIANTS = ["dots", "pulse", "bar"] as const;

describe("LoadingIndicator", () => {
	it("is a polite status that says Loading by default", () => {
		render(<LoadingIndicator />);
		const status = screen.getByRole("status");
		expect(status).toHaveAttribute("aria-live", "polite");
		expect(status).toHaveTextContent("Loading");
	});

	it("announces the label once, and follows it as it changes", () => {
		const { rerender } = render(<LoadingIndicator label="Thinking" />);
		const spoken = () => screen.getByRole("status").querySelectorAll("span:not([aria-hidden]).sr-only");
		expect(spoken()).toHaveLength(1);
		expect(spoken()[0]).toHaveTextContent("Thinking");
		expect(screen.getByText("Thinking", { selector: "[aria-hidden]" })).toBeInTheDocument();
		rerender(<LoadingIndicator label="Searching docs" />);
		expect(spoken()[0]).toHaveTextContent("Searching docs");
	});

	it("applies size, className and other attributes", () => {
		render(<LoadingIndicator size="lg" className="mine" id="wait" />);
		const status = screen.getByRole("status");
		expect(status).toHaveClass("text-base", "mine");
		expect(status).toHaveAttribute("id", "wait");
	});

	it("is not a tab stop", async () => {
		render(<LoadingIndicator />);
		await userEvent.tab();
		expect(document.body).toHaveFocus();
	});

	it.each(VARIANTS)("only moves the %s variant when motion is welcome", (variant) => {
		render(<LoadingIndicator variant={variant} />);
		const moving = screen.getByRole("status").querySelectorAll("[class*='animate-']");
		expect(moving.length).toBeGreaterThan(0);
		for (const element of moving) {
			expect(element.className).toMatch(/(^| )motion-safe:animate-/);
			expect(element.className).not.toMatch(/(^| )animate-/);
		}
	});
});
