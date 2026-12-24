import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Reasoning } from "./reasoning.js";

describe("Reasoning", () => {
	it("is closed by default and opens from the keyboard", async () => {
		const user = userEvent.setup();
		render(<Reasoning>First, compare the plans.</Reasoning>);
		const trigger = screen.getByRole("button", { name: "Thinking" });
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("First, compare the plans.")).toBeNull();

		await user.tab();
		expect(trigger).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(trigger).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("First, compare the plans.")).toBeInTheDocument();

		await user.keyboard(" ");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	it("starts open with defaultOpen", () => {
		render(<Reasoning defaultOpen>Body</Reasoning>);
		expect(screen.getByText("Body")).toBeInTheDocument();
	});

	it.each([
		[812.3000000119209, "Thought for 812ms"],
		[999.7, "Thought for 1.0s"],
		[4200, "Thought for 4.2s"],
		[12_400, "Thought for 12s"],
	])("formats %s ms", (durationMs, name) => {
		render(<Reasoning durationMs={durationMs}>Body</Reasoning>);
		expect(screen.getByRole("button", { name })).toBeInTheDocument();
	});

	it("prefers the label over the duration", () => {
		render(
			<Reasoning durationMs={4200} label="Reasoned">
				Body
			</Reasoning>,
		);
		expect(screen.getByRole("button", { name: "Reasoned" })).toBeInTheDocument();
	});

	it("draws the focus ring inside the card, which clips anything outside it", () => {
		render(<Reasoning>Body</Reasoning>);
		expect(screen.getByRole("button")).toHaveClass("focus-visible:ring-inset");
	});
});
