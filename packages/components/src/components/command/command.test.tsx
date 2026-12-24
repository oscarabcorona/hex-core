import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
} from "./command.js";

const input = () => screen.getByRole("combobox");
const optionNames = () => screen.queryAllByRole("option").map((option) => option.textContent);
// Text of the option the input points screen readers at.
const announced = () =>
	document.getElementById(input().getAttribute("aria-activedescendant") ?? "")?.textContent;

/**
 * A menu with two groups and a disabled item.
 * @returns The menu
 */
function Menu({ onSelect }: { onSelect?: (value: string) => void }) {
	return (
		<Command label="Commands">
			<CommandInput placeholder="Search" />
			<CommandList>
				<CommandEmpty>Nothing found</CommandEmpty>
				<CommandGroup heading="Tools">
					<CommandItem onSelect={onSelect}>Calendar</CommandItem>
					<CommandItem disabled onSelect={onSelect}>
						Camera
					</CommandItem>
					<CommandItem onSelect={onSelect}>Mail</CommandItem>
				</CommandGroup>
				<CommandSeparator />
				<CommandGroup heading="Account">
					<CommandItem onSelect={onSelect}>Profile</CommandItem>
				</CommandGroup>
			</CommandList>
		</Command>
	);
}

describe("Command", () => {
	it("renders a named input, a listbox and its groups", () => {
		render(<Menu />);
		expect(screen.getByRole("combobox", { name: "Commands" })).toBeInTheDocument();
		expect(screen.getByRole("listbox")).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Tools" })).toBeInTheDocument();
		expect(optionNames()).toEqual(["Calendar", "Camera", "Mail", "Profile"]);
	});

	it("puts className and other props of CommandEmpty on the option itself", () => {
		render(
			<Command label="Commands">
				<CommandList>
					<CommandEmpty className="extra" data-testid="empty">
						Nothing found
					</CommandEmpty>
				</CommandList>
			</Command>,
		);
		const empty = screen.getByRole("option", { name: "Nothing found" });
		expect(empty).toHaveClass("extra", "text-center");
		expect(empty).toBe(screen.getByTestId("empty"));
		expect(empty).toHaveAttribute("aria-disabled", "true");
	});

	it("filters while typing, and says when nothing matches", async () => {
		render(<Menu />);
		await userEvent.type(input(), "mail");
		expect(optionNames()).toEqual(["Mail"]);
		await userEvent.type(input(), "zz");
		expect(optionNames()).toEqual(["Nothing found"]);
		expect(screen.getByRole("option")).toHaveAttribute("aria-disabled", "true");
		expect(input()).not.toHaveAttribute("aria-activedescendant");
	});

	it("moves with the arrow keys past disabled items, and selects with Enter", async () => {
		const onSelect = vi.fn();
		render(<Menu onSelect={onSelect} />);
		await userEvent.type(input(), "{ArrowDown}{Enter}");
		expect(onSelect).toHaveBeenLastCalledWith("Mail");
		await userEvent.keyboard("{End}{Enter}");
		expect(onSelect).toHaveBeenLastCalledWith("Profile");
		await userEvent.keyboard("{Home}{Enter}");
		expect(onSelect).toHaveBeenLastCalledWith("Calendar");
		expect(onSelect).toHaveBeenCalledTimes(3);
	});

	it("selects with a click, but not a disabled item", async () => {
		const onSelect = vi.fn();
		render(<Menu onSelect={onSelect} />);
		await userEvent.click(screen.getByRole("option", { name: "Mail" }));
		expect(onSelect).toHaveBeenCalledExactlyOnceWith("Mail");
		expect(screen.getByRole("option", { name: "Camera" })).toHaveAttribute("aria-disabled", "true");
	});

	it("always points the input at the highlighted item", async () => {
		render(<Menu />);
		await waitFor(() => expect(announced()).toBe("Calendar"));
		await userEvent.type(input(), "{ArrowDown}");
		expect(announced()).toBe("Mail");
		await userEvent.type(input(), "prof");
		expect(announced()).toBe("Profile");
		await userEvent.clear(input());
		expect(announced()).toBe(screen.getByRole("option", { selected: true }).textContent);
	});

	it("forwards the ref and className to the input", () => {
		const ref = createRef<HTMLInputElement>();
		render(
			<Command>
				<CommandInput ref={ref} className="h-9" />
			</Command>,
		);
		expect(ref.current).toBe(input());
		expect(input()).toHaveClass("h-9", "text-base", "md:text-sm");
	});
});

describe("CommandDialog", () => {
	const dialog = (open: boolean) => (
		<CommandDialog open={open} title="Go to" description="Pick a page">
			<CommandInput />
			<CommandList>
				<CommandItem>Home</CommandItem>
			</CommandList>
		</CommandDialog>
	);

	it("leaves nothing on the page while closed", () => {
		render(dialog(false));
		expect(screen.queryByText("Go to")).not.toBeInTheDocument();
		expect(screen.queryByText("Pick a page")).not.toBeInTheDocument();
	});

	it("holds its title and description while open", () => {
		render(dialog(true));
		const popup = screen.getByRole("dialog", { name: "Go to" });
		expect(popup).toHaveAccessibleDescription("Pick a page");
		expect(popup).toContainElement(screen.getByRole("heading", { name: "Go to" }));
	});
});
