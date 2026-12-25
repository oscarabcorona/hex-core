import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	ContextMenu,
	ContextMenuCheckboxItem,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "./context-menu.js";

const onSelect = vi.fn();

/**
 * A region with its own menu.
 * @returns The test tree
 */
function Menu() {
	const [grid, setGrid] = React.useState(false);
	return (
		<ContextMenu>
			<ContextMenuTrigger>Canvas</ContextMenuTrigger>
			<ContextMenuContent className="extra">
				<ContextMenuItem onSelect={onSelect}>Copy</ContextMenuItem>
				<ContextMenuItem disabled>Paste</ContextMenuItem>
				<ContextMenuCheckboxItem checked={grid} onCheckedChange={setGrid}>
					Grid
				</ContextMenuCheckboxItem>
			</ContextMenuContent>
		</ContextMenu>
	);
}

const open = () => fireEvent.contextMenu(screen.getByText("Canvas"));

describe("ContextMenu", () => {
	it("opens on right click, moves with the arrows, and runs the chosen item", async () => {
		onSelect.mockClear();
		const user = userEvent.setup();
		render(<Menu />);
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
		open();
		expect(screen.getByRole("menu")).toHaveClass("extra");
		await user.keyboard("{ArrowDown}{ArrowDown}");
		expect(screen.getByRole("menuitemcheckbox", { name: "Grid" })).toHaveFocus();
		await user.keyboard("{Home}{Enter}");
		expect(onSelect).toHaveBeenCalledOnce();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("closes on Escape and remembers a checked item", async () => {
		const user = userEvent.setup();
		render(<Menu />);
		open();
		await user.click(screen.getByRole("menuitemcheckbox", { name: "Grid" }));
		open();
		expect(screen.getByRole("menuitemcheckbox", { name: "Grid" })).toBeChecked();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("scrolls when long, and keeps a focus outline for forced colors", () => {
		render(<Menu />);
		open();
		expect(screen.getByRole("menu")).toHaveClass(
			"max-h-[var(--radix-context-menu-content-available-height)]",
			"overflow-y-auto",
		);
		const item = screen.getByRole("menuitem", { name: "Copy" });
		expect(item).toHaveClass("focus:outline-hidden");
		expect(item).not.toHaveClass("outline-none");
	});
});
