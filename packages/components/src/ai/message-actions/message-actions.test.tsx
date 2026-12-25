import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MessageActions } from "./message-actions.js";

describe("MessageActions", () => {
	it("renders its buttons in order and merges className", () => {
		render(
			<MessageActions data-testid="row" className="mt-4">
				<button type="button">Copy</button>
				<button type="button">Retry</button>
			</MessageActions>,
		);
		expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Copy", "Retry"]);
		expect(screen.getByTestId("row")).toHaveClass("mt-4");
		expect(screen.getByTestId("row")).not.toHaveClass("mt-2");
	});

	it("lets the keyboard reach and press each button", async () => {
		const user = userEvent.setup();
		const onCopy = vi.fn();
		const onRetry = vi.fn();
		render(
			<MessageActions>
				<button type="button" onClick={onCopy}>
					Copy
				</button>
				<button type="button" onClick={onRetry}>
					Retry
				</button>
			</MessageActions>,
		);
		await user.tab();
		await user.keyboard("{Enter}");
		await user.tab();
		await user.keyboard(" ");
		expect(onCopy).toHaveBeenCalledTimes(1);
		expect(onRetry).toHaveBeenCalledTimes(1);
	});

	it("is dimmed at rest and at full strength on hover or focus", () => {
		render(
			<MessageActions data-testid="row">
				<button type="button">Copy</button>
			</MessageActions>,
		);
		expect(screen.getByTestId("row")).toHaveClass(
			"opacity-60",
			"hover:opacity-100",
			"focus-within:opacity-100",
			"group-hover/message:opacity-100",
		);
	});
});
