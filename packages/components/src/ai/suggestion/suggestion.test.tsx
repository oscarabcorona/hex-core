import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Suggestion } from "./suggestion.js";

describe("Suggestion", () => {
	it("is a button that does not submit forms by default", () => {
		render(<Suggestion onSelect={() => undefined}>Try this</Suggestion>);
		expect(screen.getByRole("button", { name: "Try this" })).toHaveAttribute("type", "button");
	});

	it("passes value to onSelect, and still calls onClick", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		const onClick = vi.fn();
		render(
			<Suggestion value="full prompt" onSelect={onSelect} onClick={onClick}>
				Short
			</Suggestion>,
		);
		await user.click(screen.getByRole("button"));
		expect(onSelect).toHaveBeenCalledExactlyOnceWith("full prompt");
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it("falls back to the visible text when there is no value", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		render(
			<Suggestion onSelect={onSelect}>
				<svg aria-hidden />
				<span>Plan a trip</span>
			</Suggestion>,
		);
		await user.click(screen.getByRole("button"));
		expect(onSelect).toHaveBeenCalledWith("Plan a trip");
	});

	it("works with Enter and Space", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		render(<Suggestion onSelect={onSelect}>Go</Suggestion>);
		await user.tab();
		expect(screen.getByRole("button")).toHaveFocus();
		await user.keyboard("{Enter}");
		await user.keyboard(" ");
		expect(onSelect).toHaveBeenCalledTimes(2);
	});

	it("does nothing while disabled", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		render(
			<Suggestion onSelect={onSelect} disabled>
				Go
			</Suggestion>,
		);
		await user.click(screen.getByRole("button"));
		await user.tab();
		expect(screen.getByRole("button")).not.toHaveFocus();
		expect(onSelect).not.toHaveBeenCalled();
	});
});
