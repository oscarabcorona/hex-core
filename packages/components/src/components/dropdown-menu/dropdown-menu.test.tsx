import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "./dropdown-menu.js";

const onSelect = vi.fn();

/**
 * A menu with every kind of item.
 * @returns The test tree
 */
function Menu() {
	const [bar, setBar] = React.useState(false);
	const [sort, setSort] = React.useState("new");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger>Actions</DropdownMenuTrigger>
			<DropdownMenuContent className="extra">
				<DropdownMenuItem onSelect={onSelect}>Copy</DropdownMenuItem>
				<DropdownMenuItem disabled>Paste</DropdownMenuItem>
				<DropdownMenuSub>
					<DropdownMenuSubTrigger>Share</DropdownMenuSubTrigger>
					<DropdownMenuSubContent>
						<DropdownMenuItem onSelect={onSelect}>Email</DropdownMenuItem>
					</DropdownMenuSubContent>
				</DropdownMenuSub>
				<DropdownMenuCheckboxItem checked={bar} onCheckedChange={setBar}>
					Bar
				</DropdownMenuCheckboxItem>
				<DropdownMenuRadioGroup value={sort} onValueChange={setSort}>
					<DropdownMenuRadioItem value="new">Newest</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value="old">Oldest</DropdownMenuRadioItem>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/**
 * Render the menu and open it from the keyboard.
 * @returns The user
 */
async function setup() {
	onSelect.mockClear();
	const user = userEvent.setup();
	render(<Menu />);
	screen.getByRole("button", { name: "Actions" }).focus();
	await user.keyboard("{Enter}");
	return user;
}

const item = (name: string) => screen.getByRole("menuitem", { name });

describe("DropdownMenu", () => {
	it("moves with the arrows, skips disabled items, and runs the chosen one", async () => {
		const user = await setup();
		expect(screen.getByRole("menu", { name: "Actions" })).toHaveClass("extra");
		expect(item("Copy")).toHaveFocus();
		await user.keyboard("{ArrowDown}");
		expect(item("Share")).toHaveFocus();
		await user.keyboard("{End}");
		expect(screen.getByRole("menuitemradio", { name: "Oldest" })).toHaveFocus();
		await user.keyboard("{Home}{Enter}");
		expect(onSelect).toHaveBeenCalledOnce();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("closes on Escape and returns focus to the trigger", async () => {
		const user = await setup();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
		await waitFor(() => expect(screen.getByRole("button", { name: "Actions" })).toHaveFocus());
	});

	it("remembers checkbox and radio choices", async () => {
		const user = await setup();
		await user.click(screen.getByRole("menuitemcheckbox", { name: "Bar" }));
		await user.click(screen.getByRole("button", { name: "Actions" }));
		expect(screen.getByRole("menuitemcheckbox", { name: "Bar" })).toBeChecked();
		await user.click(screen.getByRole("menuitemradio", { name: "Oldest" }));
		await user.click(screen.getByRole("button", { name: "Actions" }));
		expect(screen.getByRole("menuitemradio", { name: "Oldest" })).toBeChecked();
		expect(screen.getByRole("menuitemradio", { name: "Newest" })).not.toBeChecked();
	});

	it("opens a submenu with ArrowRight and closes only that with ArrowLeft", async () => {
		const user = await setup();
		await user.keyboard("{ArrowDown}{ArrowRight}");
		await waitFor(() => expect(item("Email")).toHaveFocus());
		// The parent panel scrolls, so a submenu inside it would be clipped.
		expect(screen.getByRole("menu", { name: "Actions" })).not.toContainElement(item("Email"));
		await user.keyboard("{ArrowLeft}");
		expect(screen.queryByRole("menuitem", { name: "Email" })).not.toBeInTheDocument();
		expect(item("Share")).toHaveFocus();
		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(item("Email")).toHaveFocus());
		await user.keyboard("{Enter}");
		expect(onSelect).toHaveBeenCalledOnce();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("scrolls when long, and keeps a focus outline for forced colors", async () => {
		await setup();
		expect(screen.getByRole("menu")).toHaveClass(
			"max-h-[var(--radix-dropdown-menu-content-available-height)]",
			"overflow-y-auto",
		);
		for (const element of [item("Copy"), item("Share")]) {
			expect(element).toHaveClass("focus:outline-hidden");
			expect(element).not.toHaveClass("outline-none");
		}
	});
});
