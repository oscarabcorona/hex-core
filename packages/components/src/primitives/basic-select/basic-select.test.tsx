// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { BasicSelect } from "./basic-select.js";

const options = (
	<>
		<option value="free">Free</option>
		<option value="pro">Pro</option>
	</>
);

describe("BasicSelect", () => {
	it("is a named native select on its first option", () => {
		render(<BasicSelect aria-label="Plan">{options}</BasicSelect>);
		const select = screen.getByRole("combobox", { name: "Plan" });
		expect(select.tagName).toBe("SELECT");
		expect(select).toHaveValue("free");
	});

	it("reports the chosen value", async () => {
		const onValueChange = vi.fn();
		const onChange = vi.fn();
		render(
			<BasicSelect aria-label="Plan" onValueChange={onValueChange} onChange={onChange}>
				{options}
			</BasicSelect>,
		);
		await userEvent.selectOptions(screen.getByRole("combobox"), "pro");
		expect(screen.getByRole("combobox")).toHaveValue("pro");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("pro");
		expect(onChange).toHaveBeenCalledOnce();
	});

	it("starts on the placeholder, which fails a required check", async () => {
		render(
			<BasicSelect aria-label="Plan" placeholder="Choose a plan" required>
				{options}
			</BasicSelect>,
		);
		const select = screen.getByRole<HTMLSelectElement>("combobox");
		expect(select).toHaveValue("");
		expect(select.selectedOptions[0]).toHaveTextContent("Choose a plan");
		expect(select).toBeRequired();
		await userEvent.selectOptions(select, "pro");
		expect(select).toHaveValue("pro");
	});

	it("keeps a default value when there is also a placeholder", () => {
		render(
			<BasicSelect aria-label="Plan" placeholder="Choose" defaultValue="pro">
				{options}
			</BasicSelect>,
		);
		expect(screen.getByRole("combobox")).toHaveValue("pro");
	});

	it("only changes a controlled value through its owner", async () => {
		const onValueChange = vi.fn();
		render(
			<BasicSelect aria-label="Plan" value="free" onValueChange={onValueChange}>
				{options}
			</BasicSelect>,
		);
		await userEvent.selectOptions(screen.getByRole("combobox"), "pro");
		expect(onValueChange).toHaveBeenCalledWith("pro");
		expect(screen.getByRole("combobox")).toHaveValue("free");
	});

	it("submits under its name, honors disabled, and forwards ref and className", () => {
		const ref = createRef<HTMLSelectElement>();
		render(
			<form data-testid="form">
				<BasicSelect ref={ref} aria-label="Plan" name="plan" defaultValue="pro" className="w-40">
					{options}
				</BasicSelect>
				<BasicSelect aria-label="Seats" name="seats" disabled>
					{options}
				</BasicSelect>
			</form>,
		);
		const form = screen.getByTestId<HTMLFormElement>("form");
		const data = new FormData(form);
		expect(data.get("plan")).toBe("pro");
		expect(screen.getByRole("combobox", { name: "Seats" })).toBeDisabled();
		expect(ref.current).toBe(screen.getByRole("combobox", { name: "Plan" }));
		expect(form.firstElementChild).toHaveClass("w-40");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<BasicSelect
					form="reset-form"
					aria-label="Plan"
					name="plan"
					defaultValue="pro"
					placeholder="Choose"
					onValueChange={onValueChange}
				>
					{options}
				</BasicSelect>
			</>,
		);
		await userEvent.selectOptions(screen.getByRole("combobox"), "free");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("combobox")).toHaveValue("pro");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["plan", "pro"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("keeps a controlled value on reset, and returns to an empty placeholder", async () => {
		render(
			<form data-testid="form">
				<BasicSelect aria-label="Plan" name="plan" value="pro">
					{options}
				</BasicSelect>
				<BasicSelect aria-label="Next plan" placeholder="Choose">
					{options}
				</BasicSelect>
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Next plan" }), "pro");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("combobox", { name: "Plan" })).toHaveValue("pro");
		expect(screen.getByRole("combobox", { name: "Next plan" })).toHaveValue("");
		expect(new FormData(screen.getByTestId<HTMLFormElement>("form")).get("plan")).toBe("pro");
	});
});

it("uses 16px text on phones, so iOS does not zoom in", () => {
	render(
		<BasicSelect aria-label="Plan">
			<option value="free">Free</option>
		</BasicSelect>,
	);
	expect(screen.getByRole("combobox")).toHaveClass("text-base", "md:text-sm");
});
