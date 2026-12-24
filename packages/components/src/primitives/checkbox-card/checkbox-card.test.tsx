// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckboxCard, type CheckboxCardProps } from "./checkbox-card.js";

describe("CheckboxCard", () => {
	it("is a checkbox named by the title and described by the description", () => {
		render(<CheckboxCard title="Backups" description="Kept for 30 days" />);
		const checkbox = screen.getByRole("checkbox", { name: "Backups" });
		expect(checkbox).toHaveAccessibleDescription("Kept for 30 days");
		expect(checkbox).not.toBeChecked();
	});

	it("toggles from anywhere on the card", async () => {
		const onCheckedChange = vi.fn();
		render(
			<CheckboxCard title="Backups" description="Kept for 30 days" onCheckedChange={onCheckedChange}>
				<span>$5 a month</span>
			</CheckboxCard>,
		);
		await userEvent.click(screen.getByText("Kept for 30 days"));
		expect(onCheckedChange).toHaveBeenLastCalledWith(true);
		await userEvent.click(screen.getByText("$5 a month"));
		expect(onCheckedChange).toHaveBeenLastCalledWith(false);
		expect(onCheckedChange).toHaveBeenCalledTimes(2);
	});

	it("toggles with Space", async () => {
		render(<CheckboxCard title="Backups" />);
		await userEvent.tab();
		expect(screen.getByRole("checkbox")).toHaveFocus();
		await userEvent.keyboard(" ");
		expect(screen.getByRole("checkbox")).toBeChecked();
	});

	it("follows a controlled value, including indeterminate", async () => {
		const { rerender } = render(<CheckboxCard title="Backups" checked={false} />);
		await userEvent.click(screen.getByRole("checkbox"));
		expect(screen.getByRole("checkbox")).not.toBeChecked();
		rerender(<CheckboxCard title="Backups" checked="indeterminate" />);
		expect(screen.getByRole("checkbox")).toBePartiallyChecked();
	});

	it("is inert when disabled", async () => {
		const onCheckedChange = vi.fn();
		render(<CheckboxCard title="Backups" disabled onCheckedChange={onCheckedChange} />);
		await userEvent.click(screen.getByText("Backups"));
		expect(screen.getByRole("checkbox")).toBeDisabled();
		expect(onCheckedChange).not.toHaveBeenCalled();
	});

	it("submits its value when ticked", async () => {
		render(
			<form aria-label="f">
				<CheckboxCard name="addons" value="backups" title="Backups" defaultChecked />
				<CheckboxCard name="addons" value="logs" title="Logs" />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).getAll("addons")).toEqual(["backups"]);
	});

	it("passes required and aria-invalid to the checkbox", () => {
		render(<CheckboxCard title="Terms" required aria-invalid />);
		expect(screen.getByRole("checkbox")).toBeRequired();
		expect(screen.getByRole("checkbox")).toBeInvalid();
	});

	it("hides the icon from assistive technology, and forwards ref and className", () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(
			<CheckboxCard ref={ref} title="Backups" className="custom" icon={<svg data-testid="icon" />} />,
		);
		expect(screen.getByTestId("icon").closest("[aria-hidden=true]")).not.toBeNull();
		expect(ref.current).toBe(screen.getByRole("checkbox"));
		expect(ref.current?.closest("label")).toHaveClass("custom");
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: CheckboxCardProps["checked"]; onChange: (value: CheckboxCardProps["checked"]) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: CheckboxCardProps["checked"]) => {
			setValue(next);
			onChange(next);
		};
		return <CheckboxCard title="Backups" name="a" value="b" checked={value} onCheckedChange={handleChange} />;
	}

	/**
	 * Reset the form the way the browser does: the event, then the native inputs.
	 * @returns What the form would submit afterwards
	 */
	function resetForm(): [string, FormDataEntryValue][] {
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		act(() => form.reset());
		return [...new FormData(form).entries()];
	}

	it("returns to the default without reporting a change", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<CheckboxCard title="Backups" name="a" value="b" defaultChecked onCheckedChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByRole("checkbox"));
		expect(onChange).toHaveBeenCalledWith(false);
		onChange.mockClear();
		expect(resetForm()).toEqual([["a", "b"]]);
		expect(screen.getByRole("checkbox")).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={false} onChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByRole("checkbox"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["a", "b"]]);
		expect(screen.getByRole("checkbox")).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<CheckboxCard title="Backups" name="a" value="b" onCheckedChange={onChange} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("checkbox"));
		onChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["a", "b"]]);
		expect(onChange).not.toHaveBeenCalled();
	});
});
