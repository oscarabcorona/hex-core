// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "../../primitives/checkbox/checkbox.js";
import { MaskInput } from "../../primitives/mask-input/mask-input.js";
import { NumberField } from "../../primitives/number-field/number-field.js";
import { PasswordField } from "../../primitives/password-field/password-field.js";
import { Switch } from "../../primitives/switch/switch.js";
import { Textarea } from "../../primitives/textarea/textarea.js";
import { Field, FieldControl, FieldDescription, FieldError, FieldLabel } from "./field.js";

describe("Field", () => {
	it("names and describes the control by id", async () => {
		render(
			<Field>
				<FieldLabel>Email</FieldLabel>
				<FieldControl type="email" />
				<FieldDescription>Used for receipts</FieldDescription>
				<FieldError />
			</Field>,
		);
		const input = screen.getByRole("textbox", { name: "Email" });
		expect(input).toHaveAccessibleDescription("Used for receipts");
		expect(input).toBeValid();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		await userEvent.click(screen.getByText("Email"));
		expect(input).toHaveFocus();
	});

	it("shows the validate message on blur and clears it once fixed", async () => {
		render(
			<Field validate={(value) => (value === "admin" ? "That name is taken" : null)}>
				<FieldLabel>Username</FieldLabel>
				<FieldControl />
				<FieldError />
			</Field>,
		);
		const input = screen.getByRole("textbox", { name: "Username" });
		await userEvent.type(input, "admin");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		await userEvent.tab();
		expect(await screen.findByRole("alert")).toHaveTextContent("That name is taken");
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(input).toHaveAccessibleDescription("That name is taken");
		await userEvent.type(input, "2");
		await userEvent.tab();
		expect(input).not.toHaveAttribute("aria-invalid");
	});

	it("validates while typing in onChange mode", async () => {
		render(
			<Field
				validationMode="onChange"
				validate={(value) => (String(value).length < 3 ? "Too short" : null)}
			>
				<FieldLabel>Code</FieldLabel>
				<FieldControl />
				<FieldError />
			</Field>,
		);
		await userEvent.type(screen.getByRole("textbox"), "a");
		expect(await screen.findByRole("alert")).toHaveTextContent("Too short");
	});

	it("words each failed check separately with match", async () => {
		render(
			<Field>
				<FieldLabel>Email</FieldLabel>
				<FieldControl required />
				<FieldError match="valueMissing">Enter your email</FieldError>
				<FieldError match="typeMismatch">That is not an email</FieldError>
			</Field>,
		);
		const input = screen.getByRole("textbox");
		await userEvent.type(input, "a");
		await userEvent.clear(input);
		await userEvent.tab();
		expect(await screen.findByRole("alert")).toHaveTextContent("Enter your email");
	});

	it("shows an error set from outside", () => {
		render(
			<Field invalid>
				<FieldLabel>Email</FieldLabel>
				<FieldControl />
				<FieldError>Already registered</FieldError>
			</Field>,
		);
		expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("alert")).toHaveTextContent("Already registered");
	});

	it("passes its name and disabled state to the control", () => {
		render(
			<form data-testid="form">
				<Field name="email">
					<FieldControl aria-label="Email" defaultValue="a@b.co" />
				</Field>
				<Field disabled>
					<FieldLabel>Phone</FieldLabel>
					<FieldControl />
				</Field>
			</form>,
		);
		const data = new FormData(screen.getByTestId<HTMLFormElement>("form"));
		expect(data.get("email")).toBe("a@b.co");
		expect(screen.getByRole("textbox", { name: "Phone" })).toBeDisabled();
	});

	it("connects another control with asChild", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<Field>
					<FieldLabel>Bio</FieldLabel>
					<FieldControl asChild onValueChange={onValueChange}>
						<Textarea rows={2} />
					</FieldControl>
					<FieldDescription>Shown on your profile</FieldDescription>
				</Field>
				<Field>
					<FieldLabel>Alerts</FieldLabel>
					<FieldControl asChild>
						<Switch />
					</FieldControl>
				</Field>
				<Field>
					<FieldLabel>Expiry</FieldLabel>
					<FieldControl asChild>
						<MaskInput mask="99/99" />
					</FieldControl>
				</Field>
			</>,
		);
		const bio = screen.getByRole("textbox", { name: "Bio" });
		expect(bio.tagName).toBe("TEXTAREA");
		expect(bio).toHaveAccessibleDescription("Shown on your profile");
		await userEvent.type(bio, "Hi");
		expect(onValueChange).toHaveBeenLastCalledWith("Hi");
		const alerts = screen.getByRole("switch", { name: "Alerts" });
		await userEvent.click(alerts);
		expect(alerts).toBeChecked();
		const expiry = screen.getByRole("textbox", { name: "Expiry" });
		await userEvent.type(expiry, "1228");
		expect(expiry).toHaveValue("12/28");
	});

	it("connects NumberField and PasswordField without FieldControl", () => {
		render(
			<>
				<Field>
					<FieldLabel>Seats</FieldLabel>
					<NumberField />
				</Field>
				<Field>
					<FieldLabel>Password</FieldLabel>
					<PasswordField strength="Weak" />
					<FieldDescription>12 characters or more</FieldDescription>
				</Field>
			</>,
		);
		expect(screen.getByRole("spinbutton", { name: "Seats" })).toBeInTheDocument();
		const password = screen.getByLabelText("Password", { selector: "input" });
		expect(password).toHaveAccessibleDescription(/Weak/);
		expect(password).toHaveAccessibleDescription(/12 characters or more/);
	});

	it("forwards ref and className to the root and the control", () => {
		const root = createRef<HTMLDivElement>();
		const control = createRef<HTMLInputElement>();
		render(
			<Field ref={root} className="w-60">
				<FieldControl ref={control} aria-label="Email" className="w-40" />
			</Field>,
		);
		expect(root.current).toHaveClass("w-60");
		expect(control.current).toBe(screen.getByRole("textbox"));
		expect(control.current).toHaveClass("w-40");
	});

	it("goes back to its default value and drops the error when the form is reset", async () => {
		render(
			<form data-testid="form">
				<Field name="user" validate={(value) => (value === "admin" ? "Taken" : null)}>
					<FieldLabel>Username</FieldLabel>
					<FieldControl defaultValue="ada" />
					<FieldError />
				</Field>
				<Field name="expiry">
					<FieldLabel>Expiry</FieldLabel>
					<FieldControl asChild>
						<MaskInput mask="99/99" />
					</FieldControl>
				</Field>
				<button type="reset">Reset</button>
			</form>,
		);
		const user = () => screen.getByRole("textbox", { name: "Username" });
		await userEvent.clear(user());
		await userEvent.type(user(), "admin");
		await userEvent.type(screen.getByRole("textbox", { name: "Expiry" }), "1228");
		expect(await screen.findByRole("alert")).toHaveTextContent("Taken");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(user()).toHaveValue("ada");
		expect(user()).not.toHaveAttribute("aria-invalid");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Expiry" })).toHaveValue("");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([
			["user", "ada"],
			["expiry", ""],
		]);
	});

	it("keeps focus and the ref on a scripted reset", async () => {
		const root = createRef<HTMLDivElement>();
		render(
			<form data-testid="form">
				<Field ref={root} name="user">
					<FieldLabel>Username</FieldLabel>
					<FieldControl />
				</Field>
			</form>,
		);
		await userEvent.type(screen.getByRole("textbox"), "ada");
		expect(root.current).toContainElement(screen.getByRole("textbox"));
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(screen.getByRole("textbox")).toHaveValue("");
		expect(screen.getByRole("textbox")).toHaveFocus();
		expect(root.current).toContainElement(screen.getByRole("textbox"));
	});
});

describe("validate with a toggle", () => {
	const mustBeOn = (value: unknown) => (value === true ? null : "Turn it on");

	it.each([
		["switch", <Switch key="s" />],
		["checkbox", <Checkbox key="c" />],
	])("runs on change for a %s with true or false", async (role, control) => {
		const validate = vi.fn(mustBeOn);
		render(
			<Field validationMode="onChange" validate={validate}>
				<FieldLabel>Terms</FieldLabel>
				<FieldControl asChild>{control}</FieldControl>
				<FieldError />
			</Field>,
		);
		const toggle = screen.getByRole(role, { name: "Terms" });
		await userEvent.click(toggle);
		await waitFor(() => expect(validate).toHaveBeenLastCalledWith(true));
		await userEvent.click(toggle);
		expect(await screen.findByRole("alert")).toHaveTextContent("Turn it on");
		expect(validate).toHaveBeenLastCalledWith(false);
		await userEvent.click(toggle);
		await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
	});

	it("runs on blur by default, and clears the message once fixed", async () => {
		render(
			<Field validate={mustBeOn}>
				<FieldLabel>Terms</FieldLabel>
				<FieldControl asChild>
					<Switch />
				</FieldControl>
				<FieldError />
			</Field>,
		);
		await userEvent.tab();
		await userEvent.tab();
		expect(await screen.findByRole("alert")).toHaveTextContent("Turn it on");
		await userEvent.click(screen.getByRole("switch"));
		await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Field name="e">
					<FieldControl aria-label="Email" />
				</Field>
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(screen.getByRole("textbox"), "ada");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["e", "ada"]]);
	});
});
