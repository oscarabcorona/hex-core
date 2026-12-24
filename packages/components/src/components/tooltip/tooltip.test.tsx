import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip.js";

/** Render a tooltip that opens at once. */
function setup() {
	render(
		<TooltipProvider delayDuration={0}>
			<Tooltip>
				<TooltipTrigger>Save</TooltipTrigger>
				<TooltipContent data-testid="tip" className="extra">
					Saves a draft
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>,
	);
}

const trigger = () => screen.getByRole("button", { name: "Save" });

describe("Tooltip", () => {
	it("describes its trigger on keyboard focus and closes on Escape", async () => {
		const user = userEvent.setup();
		setup();
		expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
		await user.tab();
		expect(screen.getByRole("tooltip")).toHaveTextContent("Saves a draft");
		expect(trigger()).toHaveAccessibleDescription("Saves a draft");
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
		expect(trigger()).toHaveFocus();
	});

	it("opens on hover", async () => {
		setup();
		await userEvent.hover(trigger());
		expect(await screen.findByRole("tooltip")).toBeInTheDocument();
	});

	it("wraps long text instead of leaving the screen", async () => {
		setup();
		await userEvent.tab();
		expect(screen.getByTestId("tip")).toHaveClass(
			"extra",
			"max-w-[min(20rem,var(--radix-tooltip-content-available-width))]",
		);
	});
});
