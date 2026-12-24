import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./sheet.js";

/**
 * Render a closed sheet with a trigger.
 * @param side - Edge it opens from
 * @returns The open state handler
 */
function setup(side?: "top" | "bottom" | "left" | "right") {
	const onOpenChange = vi.fn();
	render(
		<Sheet onOpenChange={onOpenChange}>
			<SheetTrigger>Open</SheetTrigger>
			<SheetContent side={side}>
				<SheetTitle>Filters</SheetTitle>
				<SheetDescription>Narrow the list.</SheetDescription>
				<input aria-label="Name" />
			</SheetContent>
		</Sheet>,
	);
	return onOpenChange;
}

const button = (name: string) => screen.getByRole("button", { name });

describe("Sheet", () => {
	it("opens named and described, and closes with its button", async () => {
		const user = userEvent.setup();
		const onOpenChange = setup();
		await user.click(button("Open"));
		const sheet = screen.getByRole("dialog", { name: "Filters" });
		expect(sheet).toHaveAccessibleDescription("Narrow the list.");
		expect(sheet).toHaveClass("right-0");
		await user.click(button("Close"));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
	});

	it("opens and closes from the keyboard, keeping Tab inside", async () => {
		const user = userEvent.setup();
		setup("left");
		button("Open").focus();
		await user.keyboard("{Enter}");
		expect(screen.getByRole("dialog")).toHaveClass("left-0");
		expect(screen.getByRole("textbox")).toHaveFocus();
		await user.tab();
		expect(button("Close")).toHaveFocus();
		await user.tab();
		expect(screen.getByRole("textbox")).toHaveFocus();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		await waitFor(() => expect(button("Open")).toHaveFocus());
	});

	it.each(["top", "bottom", "left", "right"] as const)("scrolls long content from the %s", async (side) => {
		setup(side);
		await userEvent.click(button("Open"));
		expect(screen.getByRole("dialog")).toHaveClass(
			"overflow-y-auto",
			side === "top" || side === "bottom" ? "max-h-dvh" : "h-full",
		);
	});
});
