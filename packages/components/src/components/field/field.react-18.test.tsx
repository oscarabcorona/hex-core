// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Field, FieldControl, FieldError, FieldLabel } from "./field.js";

// React 18 is not installed here. Our code only reads the version, and the
// control below ignores its ref the way React 18 makes a function component do.
vi.mock("react", async (importOriginal) => ({
	...(await importOriginal<typeof import("react")>()),
	version: "18.3.1",
}));

/**
 * A function component whose ref never arrives.
 * @returns A plain input.
 */
function NoRefInput({ ref: _ref, ...props }: React.ComponentProps<"input">) {
	return <input {...props} />;
}

describe("FieldControl on React 18", () => {
	it("still finds the control, so a required error shows", async () => {
		render(
			<Field>
				<FieldLabel>City</FieldLabel>
				<FieldControl asChild required>
					<NoRefInput className="mine" />
				</FieldControl>
				<FieldError>Enter a city</FieldError>
			</Field>,
		);
		const input = screen.getByRole("textbox", { name: "City" });
		expect(input).toHaveClass("mine");
		await userEvent.type(input, "a");
		await userEvent.clear(input);
		await userEvent.tab();
		expect(await screen.findByRole("alert")).toHaveTextContent("Enter a city");
	});

	it("reads the text a select starts with", () => {
		/**
		 * A select whose ref never arrives.
		 * @returns A native select.
		 */
		function NoRefSelect({ ref: _ref, ...props }: React.ComponentProps<"select">) {
			return (
				<select {...props}>
					<option value="gb">United Kingdom</option>
				</select>
			);
		}
		render(
			<Field data-testid="field">
				<FieldLabel>Country</FieldLabel>
				<FieldControl asChild>
					<NoRefSelect />
				</FieldControl>
			</Field>,
		);
		expect(screen.getByRole("combobox", { name: "Country" })).toHaveValue("gb");
		expect(screen.getByTestId("field")).toHaveAttribute("data-filled");
	});

	it("does not hand a ref to a function component", () => {
		const seen = vi.fn();
		/**
		 * Records the props it was given.
		 * @returns A plain input.
		 */
		function Spy({ ref, ...props }: React.ComponentProps<"input">) {
			seen(ref);
			return <input {...props} />;
		}
		render(
			<Field>
				<FieldControl asChild>
					<Spy aria-label="City" />
				</FieldControl>
			</Field>,
		);
		expect(seen).toHaveBeenCalledWith(undefined);
	});
});
