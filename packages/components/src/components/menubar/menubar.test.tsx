import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "./menubar.js";

/**
 * Render a bar with two menus.
 * @returns The handler of the New item
 */
function setup() {
	const onSelect = vi.fn();
	render(
		<Menubar className="extra">
			<MenubarMenu>
				<MenubarTrigger>File</MenubarTrigger>
				<MenubarContent>
					<MenubarItem onSelect={onSelect}>New</MenubarItem>
					<MenubarItem disabled>Share</MenubarItem>
					<MenubarItem>Print</MenubarItem>
				</MenubarContent>
			</MenubarMenu>
			<MenubarMenu>
				<MenubarTrigger>Edit</MenubarTrigger>
				<MenubarContent>
					<MenubarItem>Undo</MenubarItem>
				</MenubarContent>
			</MenubarMenu>
		</Menubar>,
	);
	return onSelect;
}

const item = (name: string) => screen.getByRole("menuitem", { name });

describe("Menubar", () => {
	it("is one tab stop, and the arrows move between its menus", async () => {
		const user = userEvent.setup();
		setup();
		expect(screen.getByRole("menubar")).toHaveClass("extra");
		await user.tab();
		expect(item("File")).toHaveFocus();
		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(item("Edit")).toHaveFocus());
		await user.keyboard("{ArrowDown}");
		expect(screen.getByRole("menu", { name: "Edit" })).toBeInTheDocument();
	});

	it("skips disabled items, runs the chosen one and closes", async () => {
		const user = userEvent.setup();
		const onSelect = setup();
		await user.click(item("File"));
		await user.keyboard("{ArrowDown}{ArrowDown}");
		expect(item("Print")).toHaveFocus();
		await user.keyboard("{Home}{Enter}");
		expect(onSelect).toHaveBeenCalledOnce();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("closes on Escape and returns focus to its label", async () => {
		const user = userEvent.setup();
		setup();
		await user.click(item("File"));
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
		await waitFor(() => expect(item("File")).toHaveFocus());
	});

	it("scrolls when long, and keeps a focus outline for forced colors", async () => {
		setup();
		const trigger = item("File");
		await userEvent.click(trigger);
		expect(screen.getByRole("menu")).toHaveClass(
			"max-h-[var(--radix-menubar-content-available-height)]",
			"overflow-y-auto",
		);
		for (const element of [trigger, item("New")]) {
			expect(element).toHaveClass("focus:outline-hidden");
			expect(element).not.toHaveClass("outline-none");
		}
	});
});
