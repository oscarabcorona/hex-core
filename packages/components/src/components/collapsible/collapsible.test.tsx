import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible.js";

const parts = (
	<>
		<CollapsibleTrigger>Details</CollapsibleTrigger>
		<CollapsibleContent>Hidden text</CollapsibleContent>
	</>
);
const trigger = () => screen.getByRole("button", { name: "Details" });

describe("Collapsible", () => {
	it("shows and hides its content on click", async () => {
		const user = userEvent.setup();
		render(<Collapsible>{parts}</Collapsible>);
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("Hidden text")).not.toBeInTheDocument();
		await user.click(trigger());
		expect(trigger()).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("Hidden text")).toHaveAttribute(
			"id",
			trigger().getAttribute("aria-controls"),
		);
		await user.click(trigger());
		expect(screen.queryByText("Hidden text")).not.toBeInTheDocument();
	});

	it("toggles with Enter and Space", async () => {
		const user = userEvent.setup();
		render(<Collapsible defaultOpen>{parts}</Collapsible>);
		await user.tab();
		await user.keyboard("{Enter}");
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
		await user.keyboard(" ");
		expect(trigger()).toHaveAttribute("aria-expanded", "true");
	});

	it("can be controlled and disabled", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		const { rerender } = render(
			<Collapsible open={false} onOpenChange={onOpenChange}>
				{parts}
			</Collapsible>,
		);
		await user.click(trigger());
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
		rerender(
			<Collapsible disabled onOpenChange={onOpenChange}>
				{parts}
			</Collapsible>,
		);
		expect(trigger()).toBeDisabled();
	});
});
