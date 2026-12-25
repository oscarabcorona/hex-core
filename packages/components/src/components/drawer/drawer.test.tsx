import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerTitle,
	DrawerTrigger,
} from "./drawer.js";

/**
 * Render a closed drawer with a trigger.
 * @returns The open state handler
 */
function setup() {
	const onOpenChange = vi.fn();
	render(
		<Drawer onOpenChange={onOpenChange}>
			<DrawerTrigger>Open</DrawerTrigger>
			<DrawerContent className="extra">
				<DrawerTitle>Edit profile</DrawerTitle>
				<DrawerDescription>Change your name.</DrawerDescription>
				<DrawerClose>Cancel</DrawerClose>
			</DrawerContent>
		</Drawer>,
	);
	return onOpenChange;
}

const button = (name: string) => screen.getByRole("button", { name });

describe("Drawer", () => {
	it("opens named and described, and closes with DrawerClose", async () => {
		const user = userEvent.setup();
		const onOpenChange = setup();
		await user.click(button("Open"));
		const drawer = screen.getByRole("dialog", { name: "Edit profile" });
		expect(drawer).toHaveAccessibleDescription("Change your name.");
		expect(drawer).toHaveClass("extra");
		await user.click(button("Cancel"));
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		await waitFor(() => expect(drawer).toHaveAttribute("data-state", "closed"));
	});

	it("opens and closes from the keyboard", async () => {
		const user = userEvent.setup();
		const onOpenChange = setup();
		button("Open").focus();
		await user.keyboard("{Enter}");
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
	});

	it("moves the keyboard inside when it opens, not to the page behind it", async () => {
		const user = userEvent.setup();
		setup();
		await user.click(button("Open"));
		expect(screen.getByRole("dialog")).toHaveFocus();
	});

	it.each([false, true])("leaves focus where onOpenAutoFocus put it, with autoFocus=%s", async (autoFocus) => {
		render(
			<Drawer autoFocus={autoFocus}>
				<DrawerTrigger>Open</DrawerTrigger>
				<DrawerContent onOpenAutoFocus={() => screen.getByLabelText("Name").focus()}>
					<DrawerTitle>Edit profile</DrawerTitle>
					<input aria-label="First" />
					<input aria-label="Name" />
				</DrawerContent>
			</Drawer>,
		);
		await userEvent.click(button("Open"));
		expect(screen.getByLabelText("Name")).toHaveFocus();
	});

	it("keeps the handle in view while long content scrolls", async () => {
		setup();
		await userEvent.click(button("Open"));
		const drawer = screen.getByRole("dialog");
		expect(drawer).toHaveClass("max-h-[calc(100dvh-6rem)]");
		const [handle, scroller] = drawer.children;
		expect(handle).toHaveAttribute("aria-hidden", "true");
		expect(scroller).toHaveClass("min-h-0", "overflow-y-auto");
		expect(scroller).toContainElement(screen.getByText("Edit profile"));
	});

	it.each<[string, React.ComponentProps<typeof Drawer>, string]>([
		["with snap points", { snapPoints: [0.4, 1] }, "max-h-[100dvh]"],
		["on the right", { direction: "right" }, "max-h-[100dvh]"],
		["on the left", { direction: "left" }, "max-h-[100dvh]"],
		["on top", { direction: "top" }, "max-h-[calc(100dvh-6rem)]"],
		["with an empty snap point list", { snapPoints: [] }, "max-h-[calc(100dvh-6rem)]"],
	])("leaves room above unless it needs the full height: %s", (_, props, maxHeight) => {
		render(
			<Drawer defaultOpen {...props}>
				<DrawerContent>
					<DrawerTitle>Filters</DrawerTitle>
				</DrawerContent>
			</Drawer>,
		);
		const drawer = screen.getByRole("dialog", { name: "Filters" });
		expect(drawer.className.match(/\bmax-h-\S+/g)).toEqual([maxHeight]);
	});

	it("lets className set the maximum height", () => {
		render(
			<Drawer defaultOpen>
				<DrawerContent className="max-h-[50dvh]">
					<DrawerTitle>Filters</DrawerTitle>
				</DrawerContent>
			</Drawer>,
		);
		expect(screen.getByRole("dialog").className.match(/\bmax-h-\S+/g)).toEqual(["max-h-[50dvh]"]);
	});
});
