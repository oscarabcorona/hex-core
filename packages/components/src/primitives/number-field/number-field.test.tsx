// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { NumberField } from "./number-field.js";

describe("NumberField", () => {
	it("is a named spinbutton that reports its value and range", () => {
		render(<NumberField aria-label="Seats" min={1} max={50} defaultValue={5} />);
		const input = screen.getByRole("spinbutton", { name: "Seats" });
		expect(input).toHaveValue("5");
		expect(input).toHaveAttribute("aria-valuenow", "5");
		expect(input).toHaveAttribute("aria-valuemin", "1");
		expect(input).toHaveAttribute("aria-valuemax", "50");
	});

	it("steps with the buttons and stops at the limits", async () => {
		const onValueChange = vi.fn();
		render(
			<NumberField
				aria-label="Seats"
				min={0}
				max={4}
				step={2}
				defaultValue={2}
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Increase" }));
		expect(onValueChange).toHaveBeenLastCalledWith(4);
		expect(screen.getByRole("button", { name: "Increase" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "Decrease" }));
		expect(screen.getByRole("spinbutton")).toHaveValue("2");
	});

	it("steps with the arrow, page, Home and End keys", async () => {
		render(<NumberField aria-label="Seats" min={0} max={100} largeStep={20} defaultValue={50} />);
		const input = screen.getByRole("spinbutton");
		await userEvent.click(input);
		await userEvent.keyboard("{ArrowUp}");
		expect(input).toHaveValue("51");
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		expect(input).toHaveValue("49");
		await userEvent.keyboard("{PageUp}");
		expect(input).toHaveValue("69");
		await userEvent.keyboard("{PageDown}{PageDown}");
		expect(input).toHaveValue("29");
		await userEvent.keyboard("{End}");
		expect(input).toHaveValue("100");
		await userEvent.keyboard("{Home}");
		expect(input).toHaveValue("0");
	});

	it("pages from the text being typed, not from the last committed value", async () => {
		render(<NumberField aria-label="Seats" defaultValue={1} />);
		const input = screen.getByRole("spinbutton");
		await userEvent.clear(input);
		await userEvent.type(input, "30{PageUp}");
		expect(input).toHaveValue("40");
	});

	it("formats with Intl options and still reports a number", async () => {
		const onValueChange = vi.fn();
		render(
			<NumberField
				aria-label="Price"
				locale="de-DE"
				formatOptions={{ minimumFractionDigits: 2 }}
				defaultValue={1234.5}
				onValueChange={onValueChange}
			/>,
		);
		const input = screen.getByRole("spinbutton");
		expect(input).toHaveValue("1.234,50");
		expect(input).toHaveAttribute("aria-valuetext", "1.234,50");
		await userEvent.clear(input);
		expect(onValueChange).toHaveBeenLastCalledWith(null);
		await userEvent.type(input, "7,25");
		expect(onValueChange).toHaveBeenLastCalledWith(7.25);
	});

	it("clamps typed text on blur and reports the commit", async () => {
		const onValueCommit = vi.fn();
		render(<NumberField aria-label="Seats" max={10} onValueCommit={onValueCommit} />);
		const input = screen.getByRole("spinbutton");
		await userEvent.type(input, "99");
		await userEvent.tab();
		expect(input).toHaveValue("10");
		expect(onValueCommit).toHaveBeenLastCalledWith(10);
	});

	it("follows a controlled value", async () => {
		/**
		 * Owns the value and prints it.
		 * @returns The test component.
		 */
		function Controlled() {
			const [value, setValue] = useState<number | null>(3);
			return (
				<>
					<NumberField aria-label="Seats" value={value} onValueChange={setValue} />
					<output>{value}</output>
				</>
			);
		}
		render(<Controlled />);
		await userEvent.click(screen.getByRole("button", { name: "Increase" }));
		expect(screen.getByRole("status")).toHaveTextContent("4");
		expect(screen.getByRole("spinbutton")).toHaveValue("4");
	});

	it("submits the plain number under its name", () => {
		render(
			<form data-testid="form">
				<NumberField aria-label="Total" name="total" locale="en-US" defaultValue={1234} />
			</form>,
		);
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect(screen.getByRole("spinbutton")).toHaveValue("1,234");
		expect(new FormData(form).get("total")).toBe("1234");
	});

	it("ignores input while disabled or read-only", async () => {
		const { rerender } = render(<NumberField aria-label="Seats" defaultValue={5} disabled />);
		expect(screen.getByRole("spinbutton")).toBeDisabled();
		expect(screen.getByRole("button", { name: "Increase" })).toBeDisabled();
		rerender(<NumberField aria-label="Seats" defaultValue={5} readOnly />);
		screen.getByRole("spinbutton").focus();
		await userEvent.keyboard("{PageUp}{ArrowUp}");
		expect(screen.getByRole("spinbutton")).toHaveValue("5");
	});

	it("forwards ref to the input and className to the wrapper, and can hide the steppers", () => {
		const ref = createRef<HTMLInputElement>();
		const { container } = render(
			<NumberField ref={ref} aria-label="Seats" className="w-40" hideSteppers aria-invalid />,
		);
		expect(ref.current).toBe(screen.getByRole("spinbutton"));
		expect(ref.current).toHaveAttribute("aria-invalid", "true");
		expect(container.firstElementChild).toHaveClass("w-40");
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<NumberField
					form="reset-form"
					aria-label="Seats"
					name="seats"
					defaultValue={5}
					onValueChange={onValueChange}
				/>
			</>,
		);
		await userEvent.type(screen.getByRole("spinbutton"), "7");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("spinbutton")).toHaveValue("5");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["seats", "5"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("drops unfinished typing on a scripted reset and keeps focus", async () => {
		render(
			<form data-testid="form">
				<NumberField aria-label="Seats" name="seats" />
			</form>,
		);
		await userEvent.type(screen.getByRole("spinbutton"), "7");
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(screen.getByRole("spinbutton")).toHaveValue("");
		expect(screen.getByRole("spinbutton")).toHaveFocus();
	});

	it("keeps a controlled value on reset", async () => {
		render(
			<form data-testid="form">
				<NumberField aria-label="Seats" name="seats" value={3} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("spinbutton")).toHaveValue("3");
		expect(new FormData(screen.getByTestId<HTMLFormElement>("form")).get("seats")).toBe("3");
	});

	it("points the ref at the live input after a reset", () => {
		const ref = createRef<HTMLInputElement>();
		render(
			<form data-testid="form">
				<NumberField ref={ref} aria-label="Seats" />
			</form>,
		);
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(ref.current).toBe(screen.getByRole("spinbutton"));
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<NumberField aria-label="Seats" name="n" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(screen.getByRole("spinbutton"), "7");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["n", "7"]]);
	});
});
