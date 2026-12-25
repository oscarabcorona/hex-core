import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./hover-card.js";

/** Render a card that opens and closes at once. */
function setup() {
	render(
		<HoverCard openDelay={0} closeDelay={0}>
			<HoverCardTrigger href="#ada">Ada</HoverCardTrigger>
			<HoverCardContent data-testid="card" className="extra">
				Wrote the first program.
			</HoverCardContent>
		</HoverCard>,
	);
}

const trigger = () => screen.getByRole("link", { name: "Ada" });

describe("HoverCard", () => {
	it("opens on hover and closes when the pointer leaves", async () => {
		const user = userEvent.setup();
		setup();
		expect(screen.queryByTestId("card")).not.toBeInTheDocument();
		await user.hover(trigger());
		expect(await screen.findByTestId("card")).toHaveClass("extra");
		await user.unhover(trigger());
		await waitFor(() => expect(screen.queryByTestId("card")).not.toBeInTheDocument());
	});

	it("opens on keyboard focus and closes on Escape", async () => {
		const user = userEvent.setup();
		setup();
		await user.tab();
		expect(trigger()).toHaveFocus();
		expect(await screen.findByTestId("card")).toBeInTheDocument();
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByTestId("card")).not.toBeInTheDocument());
	});

	it("scrolls inside the room it has", async () => {
		setup();
		act(() => trigger().focus());
		expect(await screen.findByTestId("card")).toHaveClass(
			"max-h-[var(--radix-hover-card-content-available-height)]",
			"overflow-y-auto",
		);
	});
});
