import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.js";

/**
 * Render a closed popover with a trigger.
 * @returns The open state handler
 */
function setup() {
	const onOpenChange = vi.fn();
	render(
		<>
			<Popover onOpenChange={onOpenChange}>
				<PopoverTrigger>Size</PopoverTrigger>
				<PopoverContent aria-label="Dimensions" className="w-80">
					<input aria-label="Width" />
				</PopoverContent>
			</Popover>
			<button type="button">Other</button>
		</>,
	);
	return onOpenChange;
}

const button = (name: string) => screen.getByRole("button", { name });

describe("Popover", () => {
	it("opens from the keyboard, moves focus in, and gives it back on Escape", async () => {
		const user = userEvent.setup();
		setup();
		expect(button("Size")).toHaveAttribute("aria-expanded", "false");
		button("Size").focus();
		await user.keyboard("{Enter}");
		expect(button("Size")).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByRole("dialog", { name: "Dimensions" })).toHaveClass("w-80");
		expect(screen.getByRole("textbox")).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await waitFor(() => expect(button("Size")).toHaveFocus());
	});

	it("closes on a click outside", async () => {
		const user = userEvent.setup();
		const onOpenChange = setup();
		await user.click(button("Size"));
		await user.click(button("Other"));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	});

	it("scrolls inside the room it has", async () => {
		setup();
		await userEvent.click(button("Size"));
		expect(screen.getByRole("dialog")).toHaveClass(
			"max-h-[var(--radix-popover-content-available-height)]",
			"overflow-y-auto",
		);
	});
});
