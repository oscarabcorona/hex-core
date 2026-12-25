import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../../primitives/button/button.js";
import {
	FloatingActionButton,
	FloatingActionMenu,
	FloatingActionMenuItem,
	type FloatingActionMenuProps,
} from "./floating-action-button.js";

/** Component types placed under the menu trigger, which passes its ref to them. */
const slotted = vi.hoisted((): unknown[] => []);
vi.mock("../dropdown-menu/dropdown-menu.js", async (importOriginal) => {
	const original = await importOriginal<typeof import("../dropdown-menu/dropdown-menu.js")>();
	const Trigger = original.DropdownMenuTrigger;
	return {
		...original,
		DropdownMenuTrigger: (props: React.ComponentProps<typeof Trigger>) => {
			if (React.isValidElement(props.children)) slotted.push(props.children.type);
			return <Trigger {...props} />;
		},
	};
});

const icon = <svg />;

describe("FloatingActionButton", () => {
	it("is named by its label and shows the text only when extended", () => {
		const { rerender } = render(<FloatingActionButton icon={icon} label="Compose" />);
		expect(screen.getByRole("button", { name: "Compose" })).toHaveAttribute("type", "button");
		expect(screen.queryByText("Compose")).not.toBeInTheDocument();
		rerender(<FloatingActionButton icon={icon} label="Compose" extended />);
		expect(screen.getByRole("button", { name: "Compose" })).toHaveTextContent("Compose");
	});

	it("fires on click and keyboard, and not while disabled", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn();
		const { rerender } = render(
			<FloatingActionButton icon={icon} label="Compose" onClick={onClick} />,
		);
		await user.click(screen.getByRole("button"));
		await user.keyboard("{Enter}");
		expect(onClick).toHaveBeenCalledTimes(2);
		rerender(<FloatingActionButton icon={icon} label="Compose" onClick={onClick} disabled />);
		await user.click(screen.getByRole("button"));
		expect(onClick).toHaveBeenCalledTimes(2);
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(<FloatingActionButton icon={icon} label="Compose" ref={ref} className="extra" />);
		expect(ref.current).toBe(screen.getByRole("button"));
		expect(ref.current).toHaveClass("extra");
	});
});

describe("FloatingActionMenu", () => {
	/**
	 * Render a menu with one disabled item.
	 * @returns The item callbacks.
	 */
	function renderMenu(props: Partial<FloatingActionMenuProps> = {}) {
		const onFile = vi.fn();
		const onFolder = vi.fn();
		render(
			<FloatingActionMenu icon={icon} label="Create" {...props}>
				<FloatingActionMenuItem icon={icon} onSelect={onFile}>
					File
				</FloatingActionMenuItem>
				<FloatingActionMenuItem disabled>Template</FloatingActionMenuItem>
				<FloatingActionMenuItem onSelect={onFolder}>Folder</FloatingActionMenuItem>
			</FloatingActionMenu>,
		);
		return { onFile, onFolder };
	}

	it("opens from the keyboard, skips disabled items, and chooses", async () => {
		const user = userEvent.setup();
		const { onFile, onFolder } = renderMenu();
		const trigger = screen.getByRole("button", { name: "Create" });
		expect(trigger).toHaveAttribute("aria-haspopup", "menu");
		await user.tab();
		await user.keyboard("{Enter}");
		expect(await screen.findByRole("menuitem", { name: "File" })).toHaveFocus();
		await user.keyboard("{ArrowDown}");
		expect(screen.getByRole("menuitem", { name: "Folder" })).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(onFolder).toHaveBeenCalledOnce();
		expect(onFile).not.toHaveBeenCalled();
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("closes on Escape and returns focus", async () => {
		const user = userEvent.setup();
		renderMenu();
		await user.click(screen.getByRole("button", { name: "Create" }));
		expect(screen.getByRole("menu")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Create" })).toHaveFocus();
	});

	it("can be controlled", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		renderMenu({ open: false, onOpenChange });
		await user.click(screen.getByRole("button", { name: "Create" }));
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(screen.queryByRole("menu")).not.toBeInTheDocument();
	});

	it("hands the trigger's ref to Button itself, as React 18 needs", () => {
		const ref = React.createRef<HTMLButtonElement>();
		renderMenu({ ref, className: "extra", extended: true });
		expect(ref.current).toBe(screen.getByRole("button", { name: "Create" }));
		expect(ref.current).toHaveClass("extra", "rounded-full");
		expect(slotted.at(-1)).toBe(Button);
	});
});
