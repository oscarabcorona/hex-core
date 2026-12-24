// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { PasswordField } from "./password-field.js";

const toggle = () => screen.getByRole("button", { name: "Show password" });

describe("PasswordField", () => {
	it("hides the text at first and shows it with the toggle", async () => {
		const onRevealedChange = vi.fn();
		render(<PasswordField aria-label="Password" onRevealedChange={onRevealedChange} />);
		const input = screen.getByLabelText("Password", { selector: "input" });
		expect(input).toHaveAttribute("type", "password");
		expect(toggle()).toHaveAttribute("aria-pressed", "false");
		await userEvent.click(toggle());
		expect(input).toHaveAttribute("type", "text");
		expect(toggle()).toHaveAttribute("aria-pressed", "true");
		expect(onRevealedChange).toHaveBeenLastCalledWith(true);
	});

	it("reaches the toggle with the keyboard", async () => {
		render(<PasswordField aria-label="Password" />);
		await userEvent.tab();
		expect(screen.getByLabelText("Password", { selector: "input" })).toHaveFocus();
		await userEvent.tab();
		expect(toggle()).toHaveFocus();
		await userEvent.keyboard(" ");
		expect(toggle()).toHaveAttribute("aria-pressed", "true");
	});

	it("keeps focus in the input when the toggle is clicked", async () => {
		render(<PasswordField aria-label="Password" />);
		const input = screen.getByLabelText("Password", { selector: "input" });
		await userEvent.click(input);
		await userEvent.click(toggle());
		expect(input).toHaveFocus();
	});

	it("sets the autofill hint, and turns it off while the text is visible", async () => {
		render(<PasswordField aria-label="Password" autoComplete="new-password" />);
		const input = screen.getByLabelText("Password", { selector: "input" });
		expect(input).toHaveAttribute("autocomplete", "new-password");
		await userEvent.click(toggle());
		expect(input).toHaveAttribute("autocomplete", "off");
	});

	it("defaults to a sign-in autofill hint", () => {
		render(<PasswordField aria-label="Password" />);
		expect(screen.getByLabelText("Password", { selector: "input" })).toHaveAttribute(
			"autocomplete",
			"current-password",
		);
	});

	it("hides the text when its own form is submitted, not another one", () => {
		render(
			<>
				<form data-testid="own" onSubmit={(event) => event.preventDefault()}>
					<PasswordField aria-label="Password" name="password" defaultValue="abc" defaultRevealed />
				</form>
				<form data-testid="other" onSubmit={(event) => event.preventDefault()} />
			</>,
		);
		const input = screen.getByLabelText("Password", { selector: "input" });
		fireEvent.submit(screen.getByTestId("other"));
		expect(input).toHaveAttribute("type", "text");
		const own = screen.getByTestId<HTMLFormElement>("own");
		fireEvent.submit(own);
		expect(input).toHaveAttribute("type", "password");
		expect(new FormData(own).get("password")).toBe("abc");
	});

	it("follows controlled value and visibility", async () => {
		const onValueChange = vi.fn();
		render(
			<PasswordField aria-label="Password" value="abc" revealed onValueChange={onValueChange} />,
		);
		const input = screen.getByLabelText("Password", { selector: "input" });
		await userEvent.type(input, "d");
		expect(onValueChange).toHaveBeenLastCalledWith("abcd");
		expect(input).toHaveValue("abc");
		await userEvent.click(toggle());
		expect(input).toHaveAttribute("type", "text");
	});

	it("describes the input with the strength content and any outside description", () => {
		render(
			<>
				<p id="rules">At least 12 characters</p>
				<PasswordField aria-label="Password" aria-describedby="rules" strength="Weak" />
			</>,
		);
		expect(screen.getByLabelText("Password", { selector: "input" })).toHaveAccessibleDescription(
			"At least 12 characters Weak",
		);
	});

	it("disables both the input and the toggle", () => {
		render(<PasswordField aria-label="Password" disabled />);
		expect(screen.getByLabelText("Password", { selector: "input" })).toBeDisabled();
		expect(toggle()).toBeDisabled();
	});

	it("forwards ref to the input and className to the wrapper", () => {
		const ref = createRef<HTMLInputElement>();
		const { container } = render(
			<PasswordField ref={ref} aria-label="Password" className="w-60" required aria-invalid />,
		);
		expect(ref.current).toBe(screen.getByLabelText("Password", { selector: "input" }));
		expect(ref.current).toBeRequired();
		expect(ref.current).toBeInvalid();
		expect(container.firstElementChild).toHaveClass("w-60");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<PasswordField
					form="reset-form"
					aria-label="Password"
					name="password"
					defaultValue="abc"
					onValueChange={onValueChange}
				/>
			</>,
		);
		const input = screen.getByLabelText("Password", { selector: "input" });
		await userEvent.type(input, "d");
		await userEvent.click(toggle());
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(input).toHaveValue("abc");
		expect(input).toHaveAttribute("type", "password");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["password", "abc"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value and leaves it readable", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<PasswordField aria-label="Password" name="p" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "abc");
		await userEvent.click(toggle());
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["p", "abc"]]);
		expect(screen.getByLabelText("Password", { selector: "input" })).toHaveAttribute("type", "text");
	});
});
