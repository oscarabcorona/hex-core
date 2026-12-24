import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ToolCall } from "./tool-call.js";

describe("ToolCall", () => {
	it.each([
		["pending", "Pending"],
		["running", "Running"],
		["result", "Done"],
		["error", "Error"],
	] as const)("shows the %s state in words", (state, label) => {
		render(<ToolCall name="search" state={state} />);
		expect(screen.getByRole("button", { name: `search ${label}` })).toBeInTheDocument();
	});

	it("opens and closes from the keyboard", async () => {
		const user = userEvent.setup();
		render(<ToolCall name="search" state="result" args={{ query: "auth" }} result="12 hits" />);
		const trigger = screen.getByRole("button");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		await user.tab();
		await user.keyboard("{Enter}");
		expect(trigger).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText(/"query": "auth"/)).toBeInTheDocument();
		expect(screen.getByText("12 hits")).toBeInTheDocument();
		await user.keyboard(" ");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	it("says so when there is nothing to show yet", () => {
		render(<ToolCall name="search" state="pending" defaultOpen />);
		expect(screen.getByText("No arguments or result yet.")).toBeInTheDocument();
	});

	it("keeps the other arguments when one has no JSON form", () => {
		const args: Record<string, unknown> = { q: "auth", n: 10n, run: function go() {} };
		args.self = args;
		render(<ToolCall name="search" state="result" args={args} defaultOpen />);
		const box = screen.getByRole("group", { name: "Arguments" });
		expect(box).toHaveTextContent('"q": "auth"');
		expect(box).toHaveTextContent('"n": "10n"');
		expect(box).toHaveTextContent('"run": "[function go]"');
		expect(box).toHaveTextContent('"self": "[circular]"');
	});

	it("prints an object used twice both times", () => {
		const user = { id: 1 };
		render(<ToolCall name="search" state="result" args={{ from: user, to: user }} defaultOpen />);
		expect(screen.getByRole("group", { name: "Arguments" })).not.toHaveTextContent("circular");
	});

	it("shows a message when a value can't be read at all", () => {
		const args = {
			toJSON() {
				throw new Error("no");
			},
		};
		render(<ToolCall name="search" state="result" args={args} defaultOpen />);
		expect(screen.getByText("This value can't be shown.")).toBeInTheDocument();
	});

	it("limits the height of long values and lets the keyboard scroll them", async () => {
		const user = userEvent.setup();
		render(<ToolCall name="search" state="result" result={"x\n".repeat(300)} defaultOpen />);
		const box = screen.getByRole("group", { name: "Result" });
		expect(box).toHaveClass("max-h-64", "overflow-auto");
		await user.tab();
		await user.tab();
		expect(box).toHaveFocus();
	});

	it("animates a dot, not the text, and only when motion is allowed", () => {
		const { container } = render(<ToolCall name="search" state="running" />);
		expect(container.querySelector(".animate-pulse")).toBeNull();
		const dot = container.querySelector('[class~="motion-safe:animate-pulse"]');
		expect(dot).toHaveAttribute("aria-hidden", "true");
		expect(dot).toBeEmptyDOMElement();
	});

	it("draws the focus ring inside the card, which clips anything outside it", () => {
		render(<ToolCall name="search" state="result" />);
		expect(screen.getByRole("button")).toHaveClass("focus-visible:ring-inset");
	});
});
