import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../../primitives/button/button.js";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "../dropdown-menu/dropdown-menu.js";
import { ButtonGroup, ButtonGroupSeparator } from "./button-group.js";

describe("ButtonGroup", () => {
	it("is a named group that keeps every button a Tab stop", async () => {
		render(
			<ButtonGroup aria-label="Period">
				<Button>Day</Button>
				<Button>Week</Button>
			</ButtonGroup>,
		);
		expect(screen.getByRole("group", { name: "Period" })).toBeInTheDocument();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Day" })).toHaveFocus();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Week" })).toHaveFocus();
	});

	it("reports its orientation", () => {
		const { rerender } = render(<ButtonGroup aria-label="g" />);
		expect(screen.getByRole("group")).toHaveAttribute("data-orientation", "horizontal");
		rerender(<ButtonGroup aria-label="g" orientation="vertical" />);
		expect(screen.getByRole("group")).toHaveAttribute("data-orientation", "vertical");
	});

	it("hides the separator from assistive technology", () => {
		render(
			<ButtonGroup aria-label="g">
				<Button>A</Button>
				<ButtonGroupSeparator data-testid="line" />
				<Button>B</Button>
			</ButtonGroup>,
		);
		expect(screen.queryByRole("separator")).not.toBeInTheDocument();
		expect(screen.getByTestId("line")).toHaveAttribute("aria-hidden", "true");
	});

	it("works as a split button and returns focus to the menu trigger", async () => {
		const user = userEvent.setup();
		const onSquash = vi.fn();
		render(
			<ButtonGroup aria-label="Merge">
				<Button>Merge</Button>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button aria-label="More options" />
					</DropdownMenuTrigger>
					<DropdownMenuContent>
						<DropdownMenuItem onSelect={onSquash}>Squash</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</ButtonGroup>,
		);
		const trigger = screen.getByRole("button", { name: "More options" });
		trigger.focus();
		await user.keyboard("{Enter}");
		await user.click(await screen.findByRole("menuitem", { name: "Squash" }));
		expect(onSquash).toHaveBeenCalledOnce();
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	it("renders on the server and forwards ref and className", () => {
		expect(renderToString(<ButtonGroup aria-label="g" />)).toContain('role="group"');
		const ref = createRef<HTMLDivElement>();
		render(<ButtonGroup ref={ref} aria-label="g" className="custom" />);
		expect(ref.current).toBe(screen.getByRole("group"));
		expect(ref.current).toHaveClass("custom");
	});
});
