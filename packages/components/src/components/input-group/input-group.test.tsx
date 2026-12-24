// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	InputGroupText,
	InputGroupTextarea,
} from "./input-group.js";

describe("InputGroup", () => {
	it("groups an input with its addons", async () => {
		const onChange = vi.fn();
		render(
			<InputGroup aria-label="Site address">
				<InputGroupAddon>
					<InputGroupText id="scheme">https://</InputGroupText>
				</InputGroupAddon>
				<InputGroupInput aria-label="Host" aria-describedby="scheme" onChange={onChange} />
			</InputGroup>,
		);
		const input = screen.getByRole("textbox", { name: "Host" });
		expect(screen.getByRole("group", { name: "Site address" })).toContainElement(input);
		expect(input).toHaveAccessibleDescription("https://");
		await userEvent.type(input, "a");
		expect(onChange).toHaveBeenCalledOnce();
	});

	it("focuses the input when empty addon space is clicked", async () => {
		render(
			<InputGroup>
				<InputGroupAddon>USD</InputGroupAddon>
				<InputGroupInput aria-label="Amount" />
			</InputGroup>,
		);
		await userEvent.click(screen.getByText("USD"));
		expect(screen.getByRole("textbox")).toHaveFocus();
	});

	it("leaves focus on a button in the addon and runs its handler", async () => {
		const onClick = vi.fn();
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<InputGroup>
					<InputGroupInput aria-label="Link" />
					<InputGroupAddon align="end">
						<InputGroupButton onClick={onClick}>Copy</InputGroupButton>
					</InputGroupAddon>
				</InputGroup>
			</form>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Copy" }));
		expect(onClick).toHaveBeenCalledOnce();
		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByRole("button")).toHaveFocus();
	});

	it("respects an addon click handler that prevents the default", () => {
		render(
			<InputGroup>
				<InputGroupAddon onClick={(event) => event.preventDefault()}>USD</InputGroupAddon>
				<InputGroupInput aria-label="Amount" />
			</InputGroup>,
		);
		fireEvent.click(screen.getByText("USD"));
		expect(screen.getByRole("textbox")).not.toHaveFocus();
	});

	it("supports a textarea with a row of controls", async () => {
		render(
			<InputGroup>
				<InputGroupTextarea aria-label="Reply" />
				<InputGroupAddon align="block-end">0 of 200</InputGroupAddon>
			</InputGroup>,
		);
		await userEvent.click(screen.getByText("0 of 200"));
		expect(screen.getByRole("textbox", { name: "Reply" })).toHaveFocus();
		expect(screen.getByRole("textbox").tagName).toBe("TEXTAREA");
	});

	it("forwards refs, className and disabled", () => {
		const group = createRef<HTMLDivElement>();
		const input = createRef<HTMLInputElement>();
		const button = createRef<HTMLButtonElement>();
		render(
			<InputGroup ref={group} className="w-60">
				<InputGroupInput ref={input} aria-label="Amount" disabled />
				<InputGroupAddon align="end">
					<InputGroupButton ref={button} disabled>
						Max
					</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>,
		);
		expect(group.current).toBe(screen.getByRole("group"));
		expect(group.current).toHaveClass("w-60");
		expect(input.current).toBe(screen.getByRole("textbox"));
		expect(input.current).toBeDisabled();
		expect(button.current).toBe(screen.getByRole("button"));
		expect(button.current).toBeDisabled();
	});

	it("goes back to its default value when the form is reset", async () => {
		render(
			<form data-testid="form">
				<InputGroup>
					<InputGroupInput aria-label="Amount" name="amount" defaultValue="10" />
				</InputGroup>
				<InputGroup>
					<InputGroupTextarea aria-label="Note" name="note" defaultValue="Hi" />
				</InputGroup>
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(screen.getByRole("textbox", { name: "Amount" }), "5");
		await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "!");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue("10");
		expect(screen.getByRole("textbox", { name: "Note" })).toHaveValue("Hi");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([
			["amount", "10"],
			["note", "Hi"],
		]);
	});
});
