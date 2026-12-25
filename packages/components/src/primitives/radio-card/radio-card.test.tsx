// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { RadioCard, RadioCardGroup, type RadioCardGroupProps } from "./radio-card.js";

/**
 * A ready-made example shared by the tests.
 * @returns The group
 */
function Plans(props: RadioCardGroupProps) {
	return (
		<RadioCardGroup aria-label="Plan" {...props}>
			<RadioCard value="free" title="Free" description="For side projects" />
			<RadioCard value="pro" title="Pro">
				<span>$20 a month</span>
			</RadioCard>
			<RadioCard value="legacy" title="Legacy" disabled />
		</RadioCardGroup>
	);
}

const radio = (name: string) => screen.getByRole("radio", { name });

describe("RadioCard", () => {
	it("is a radio group whose radios are named and described by the card text", () => {
		render(<Plans defaultValue="free" />);
		expect(screen.getByRole("radiogroup", { name: "Plan" })).toBeInTheDocument();
		expect(radio("Free")).toBeChecked();
		expect(radio("Free")).toHaveAccessibleDescription("For side projects");
	});

	it("selects from anywhere on the card", async () => {
		const onValueChange = vi.fn();
		render(<Plans defaultValue="free" onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("$20 a month"));
		expect(radio("Pro")).toBeChecked();
		expect(radio("Free")).not.toBeChecked();
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("pro");
	});

	it("moves with the arrow keys and skips disabled cards", async () => {
		render(<Plans defaultValue="free" />);
		await userEvent.tab();
		expect(radio("Free")).toHaveFocus();
		// Focus moves on the next tick while the key is down, as in a real press.
		await userEvent.keyboard("{ArrowDown>}");
		await waitFor(() => expect(radio("Pro")).toBeChecked());
		await userEvent.keyboard("{/ArrowDown}{ArrowDown>}");
		await waitFor(() => expect(radio("Free")).toBeChecked());
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<Plans value="free" />);
		await userEvent.click(radio("Pro"));
		expect(radio("Free")).toBeChecked();
		rerender(<Plans value="pro" />);
		expect(radio("Pro")).toBeChecked();
	});

	it("is inert when disabled, as a group or per card", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<Plans onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Legacy"));
		rerender(<Plans disabled onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Free"));
		expect(radio("Free")).toBeDisabled();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("submits the selected value", () => {
		render(
			<form aria-label="f">
				<Plans name="plan" defaultValue="pro" required />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).getAll("plan")).toEqual(["pro"]);
		expect(screen.getByRole("radiogroup")).toBeRequired();
	});

	it("forwards refs and className", () => {
		const group = React.createRef<HTMLDivElement>();
		const card = React.createRef<HTMLButtonElement>();
		render(
			<RadioCardGroup ref={group} aria-label="Plan" className="grid-custom">
				<RadioCard ref={card} value="a" title="A" className="card-custom" />
			</RadioCardGroup>,
		);
		expect(group.current).toBe(screen.getByRole("radiogroup"));
		expect(group.current).toHaveClass("grid-custom");
		expect(card.current).toBe(radio("A"));
		expect(card.current?.closest("label")).toHaveClass("card-custom");
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: string; onChange: (value: string) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: string) => {
			setValue(next);
			onChange(next);
		};
		return <Plans name="plan" value={value} onValueChange={handleChange} />;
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
				<Plans name="plan" defaultValue="free" onValueChange={onChange} />
			</form>,
		);
		await userEvent.click(radio("Pro"));
		expect(onChange).toHaveBeenCalledWith("pro");
		onChange.mockClear();
		expect(resetForm()).toEqual([["plan", "free"]]);
		expect(radio("Free")).toBeChecked();
		expect(radio("Pro")).not.toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial="free" onChange={onChange} />
			</form>,
		);
		await userEvent.click(radio("Pro"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["plan", "pro"]]);
		expect(radio("Pro")).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("clears back to nothing from a reset button, and can be picked again", async () => {
		render(
			<form aria-label="f">
				<Plans name="plan" />
				<button type="reset">Reset</button>
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		await userEvent.click(radio("Pro"));
		expect(new FormData(form).getAll("plan")).toEqual(["pro"]);
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(radio("Pro")).not.toBeChecked();
		expect(new FormData(form).getAll("plan")).toEqual([]);
		await userEvent.click(radio("Pro"));
		expect(new FormData(form).getAll("plan")).toEqual(["pro"]);
	});
});

describe("cancelled form reset", () => {
	it("keeps the value and reports nothing", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Plans name="plan" defaultValue="free" onValueChange={onChange} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(radio("Pro"));
		onChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([
			["plan", "pro"],
		]);
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("RadioCardGroup ref", () => {
	// React 18 warns when a callback ref returns a function, React 19 calls it
	// in place of a final null. A plain null works in both.
	it("clears a callback ref with null on unmount", () => {
		const ref = vi.fn();
		const { unmount } = render(<RadioCardGroup aria-label="t" ref={ref} />);
		expect(ref).toHaveBeenLastCalledWith(expect.any(HTMLElement));
		unmount();
		expect(ref).toHaveBeenLastCalledWith(null);
	});
});
