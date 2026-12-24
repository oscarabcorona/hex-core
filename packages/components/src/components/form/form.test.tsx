// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { Input } from "../../primitives/input/input.js";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "./form.js";

interface ProfileProps {
	/** Help text, left out when empty. */
	description?: string;
	/** Message of the required rule. */
	required?: string;
	/** Whether to render a FormMessage. */
	withMessage?: boolean;
	/** Receives the submitted values. */
	onSubmit?: (values: { username: string }) => void;
}

/**
 * A form with one required field.
 * @returns The test component.
 */
function Profile({
	description,
	required = "Enter a username",
	withMessage = true,
	onSubmit = () => {},
}: ProfileProps) {
	const form = useForm({ defaultValues: { username: "" } });
	return (
		<Form {...form}>
			<form onSubmit={form.handleSubmit((values) => onSubmit(values))} noValidate>
				<FormField
					control={form.control}
					name="username"
					rules={{ required, validate: (value) => value !== "" }}
					render={({ field }) => (
						<FormItem>
							<FormLabel>Username</FormLabel>
							<FormControl>
								<Input {...field} />
							</FormControl>
							{description ? <FormDescription>{description}</FormDescription> : null}
							{withMessage ? <FormMessage /> : null}
						</FormItem>
					)}
				/>
				<button type="submit">Save</button>
			</form>
		</Form>
	);
}

const input = () => screen.getByRole("textbox", { name: "Username" });

describe("Form", () => {
	it("ties the label and the description to the control", async () => {
		render(<Profile description="Your public name" />);
		expect(input()).toHaveAccessibleDescription("Your public name");
		expect(input()).toHaveAttribute("aria-invalid", "false");
		await userEvent.click(screen.getByText("Username"));
		expect(input()).toHaveFocus();
	});

	it("submits the values with Enter", async () => {
		const onSubmit = vi.fn();
		render(<Profile onSubmit={onSubmit} />);
		await userEvent.type(input(), "ada{Enter}");
		await waitFor(() => expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ username: "ada" }));
	});

	it("shows the error, focuses the control, and clears it once fixed", async () => {
		const onSubmit = vi.fn();
		render(<Profile description="Your public name" onSubmit={onSubmit} />);
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(await screen.findByText("Enter a username")).toBeInTheDocument();
		expect(onSubmit).not.toHaveBeenCalled();
		expect(input()).toHaveFocus();
		expect(input()).toHaveAttribute("aria-invalid", "true");
		expect(input()).toHaveAccessibleDescription("Your public name Enter a username");
		expect(screen.getByText("Username")).toHaveClass("text-destructive");
		await userEvent.type(input(), "ada");
		await waitFor(() => expect(screen.queryByText("Enter a username")).not.toBeInTheDocument());
		expect(input()).toHaveAccessibleDescription("Your public name");
	});

	it("does not point at a description or message that is not there", async () => {
		const { rerender } = render(<Profile withMessage={false} />);
		expect(input()).not.toHaveAttribute("aria-describedby");
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		await waitFor(() => expect(input()).toHaveAttribute("aria-invalid", "true"));
		expect(input()).not.toHaveAttribute("aria-describedby");
		rerender(<Profile description="Your public name" withMessage={false} />);
		expect(input()).toHaveAccessibleDescription("Your public name");
		rerender(<Profile withMessage={false} />);
		expect(input()).not.toHaveAttribute("aria-describedby");
	});

	it("throws a clear error for a part outside FormField", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<FormLabel>Lost</FormLabel>)).toThrow(/within <FormField>|useFormContext/);
		error.mockRestore();
	});
});
