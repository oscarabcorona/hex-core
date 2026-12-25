import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "./alert-dialog.js";

/**
 * Render a closed alert dialog with a trigger.
 * @returns The action handler
 */
function setup() {
	const onAction = vi.fn();
	render(
		<AlertDialog>
			<AlertDialogTrigger>Delete</AlertDialogTrigger>
			<AlertDialogContent className="extra">
				<AlertDialogTitle>Delete the project?</AlertDialogTitle>
				<AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
				<AlertDialogCancel>Cancel</AlertDialogCancel>
				<AlertDialogAction onClick={onAction}>Yes, delete</AlertDialogAction>
			</AlertDialogContent>
		</AlertDialog>,
	);
	return onAction;
}

const button = (name: string) => screen.getByRole("button", { name });

describe("AlertDialog", () => {
	it("opens named and described, with focus on Cancel", async () => {
		const user = userEvent.setup();
		setup();
		await user.click(button("Delete"));
		const dialog = screen.getByRole("alertdialog", { name: "Delete the project?" });
		expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
		expect(dialog).toHaveClass("extra");
		expect(button("Cancel")).toHaveFocus();
	});

	it("closes on Escape and returns focus to the trigger", async () => {
		const user = userEvent.setup();
		const onAction = setup();
		button("Delete").focus();
		await user.keyboard("{Enter}");
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		await waitFor(() => expect(button("Delete")).toHaveFocus());
		expect(onAction).not.toHaveBeenCalled();
	});

	it("runs the action and closes", async () => {
		const user = userEvent.setup();
		const onAction = setup();
		await user.click(button("Delete"));
		await user.tab();
		await user.keyboard("{Enter}");
		expect(onAction).toHaveBeenCalledOnce();
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
	});

	it("scrolls when it is taller than the window", async () => {
		setup();
		await userEvent.click(button("Delete"));
		expect(screen.getByRole("alertdialog")).toHaveClass(
			"max-h-[calc(100dvh-2rem)]",
			"overflow-y-auto",
		);
	});
});
