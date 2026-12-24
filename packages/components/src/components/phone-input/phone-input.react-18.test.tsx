// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { PhoneInput } from "./phone-input.js";

// React 18 strips the ref given to a function component. This does the same to
// InputGroupInput, since the suite itself runs on React 19.
vi.mock("../input-group/input-group.js", async (importOriginal) => {
	const original = await importOriginal<typeof import("../input-group/input-group.js")>();
	return {
		...original,
		InputGroupInput: ({ ref: _ref, ...props }: React.ComponentProps<"input">) => (
			<original.InputGroupInput {...props} />
		),
	};
});

describe("PhoneInput on React 18", () => {
	it("goes back to its default when the form is reset", async () => {
		render(
			<form data-testid="form">
				<PhoneInput aria-label="Mobile" defaultCountry="GB" />
			</form>,
		);
		const input = screen.getByRole("textbox", { name: "Mobile" });
		await userEvent.click(input);
		await userEvent.paste("+33 6 12 34 56 78");
		expect(screen.getByRole("combobox")).toHaveValue("FR");
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(input).toHaveValue("");
		expect(screen.getByRole("combobox")).toHaveValue("GB");
	});

	it("refuses text that holds no number when required", async () => {
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" required />);
		const input = screen.getByRole("textbox", { name: "Mobile" });
		await userEvent.type(input, "0");
		expect(input).toBeInvalid();
	});
});
