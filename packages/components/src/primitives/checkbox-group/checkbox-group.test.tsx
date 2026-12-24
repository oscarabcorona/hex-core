// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	CheckboxGroup,
	CheckboxGroupItem,
	CheckboxGroupParent,
	type CheckboxGroupProps,
} from "./checkbox-group.js";

/**
 * A ready-made example shared by the tests.
 * @returns The group
 */
function Toppings(props: CheckboxGroupProps) {
	return (
		<CheckboxGroup aria-label="Toppings" allValues={["olives", "basil", "corn"]} {...props}>
			<CheckboxGroupParent>All toppings</CheckboxGroupParent>
			<CheckboxGroupItem value="olives" description="Black, pitted">
				Olives
			</CheckboxGroupItem>
			<CheckboxGroupItem value="basil">Basil</CheckboxGroupItem>
			<CheckboxGroupItem value="corn">Corn</CheckboxGroupItem>
		</CheckboxGroup>
	);
}

const box = (name: string) => screen.getByRole("checkbox", { name });

describe("CheckboxGroup", () => {
	it("is a named group of named, described checkboxes", () => {
		render(<Toppings defaultValue={["olives"]} />);
		expect(screen.getByRole("group", { name: "Toppings" })).toBeInTheDocument();
		expect(box("Olives")).toBeChecked();
		expect(box("Olives")).toHaveAccessibleDescription("Black, pitted");
		expect(box("Basil")).not.toBeChecked();
	});

	it("toggles by clicking the label or pressing Space", async () => {
		const onValueChange = vi.fn();
		render(<Toppings onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Basil"));
		expect(onValueChange).toHaveBeenLastCalledWith(["basil"]);
		expect(box("Basil")).toBeChecked();
		box("Corn").focus();
		await userEvent.keyboard(" ");
		expect(onValueChange).toHaveBeenLastCalledWith(["basil", "corn"]);
		await userEvent.keyboard(" ");
		expect(onValueChange).toHaveBeenLastCalledWith(["basil"]);
	});

	it("shows a mixed parent, then selects and clears all", async () => {
		const onValueChange = vi.fn();
		render(<Toppings defaultValue={["basil"]} onValueChange={onValueChange} />);
		expect(box("All toppings")).toBePartiallyChecked();
		await userEvent.click(screen.getByText("All toppings"));
		expect(onValueChange).toHaveBeenLastCalledWith(["olives", "basil", "corn"]);
		expect(box("All toppings")).toBeChecked();
		await userEvent.click(screen.getByText("All toppings"));
		expect(onValueChange).toHaveBeenLastCalledWith([]);
		expect(box("All toppings")).not.toBeChecked();
	});

	it("leaves a disabled item alone when selecting all", async () => {
		const onValueChange = vi.fn();
		render(
			<CheckboxGroup aria-label="g" allValues={["a", "b"]} onValueChange={onValueChange}>
				<CheckboxGroupParent>All</CheckboxGroupParent>
				<CheckboxGroupItem value="a">A</CheckboxGroupItem>
				<CheckboxGroupItem value="b" disabled>
					B
				</CheckboxGroupItem>
			</CheckboxGroup>,
		);
		await userEvent.click(box("All"));
		expect(onValueChange).toHaveBeenLastCalledWith(["a"]);
		expect(box("All")).toBePartiallyChecked();
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<Toppings value={["corn"]} />);
		await userEvent.click(box("Basil"));
		expect(box("Basil")).not.toBeChecked();
		rerender(<Toppings value={["basil"]} />);
		expect(box("Basil")).toBeChecked();
		expect(box("Corn")).not.toBeChecked();
	});

	it("is inert when disabled", async () => {
		const onValueChange = vi.fn();
		render(<Toppings disabled onValueChange={onValueChange} />);
		expect(box("Basil")).toHaveAttribute("aria-disabled", "true");
		await userEvent.click(screen.getByText("Basil"));
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("submits every ticked value but never the parent", () => {
		render(
			<form aria-label="f">
				<Toppings name="toppings" defaultValue={["olives", "basil", "corn"]} />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect([...new FormData(form).entries()]).toEqual([
			["toppings", "olives"],
			["toppings", "basil"],
			["toppings", "corn"],
		]);
	});

	it("blocks submission until one is ticked when required", async () => {
		render(
			<form aria-label="f">
				<Toppings name="toppings" required />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(form.checkValidity()).toBe(false);
		await userEvent.click(box("Corn"));
		expect(form.checkValidity()).toBe(true);
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<Toppings ref={ref} className="custom" />);
		expect(ref.current).toBe(screen.getByRole("group"));
		expect(ref.current).toHaveClass("custom");
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: string[]; onChange: (value: string[]) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: string[]) => {
			setValue(next);
			onChange(next);
		};
		return <Toppings name="t" value={value} onValueChange={handleChange} />;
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
				<Toppings name="t" defaultValue={["basil"]} onValueChange={onChange} />
			</form>,
		);
		await userEvent.click(box("All toppings"));
		expect(onChange).toHaveBeenCalledWith(["olives", "basil", "corn"]);
		onChange.mockClear();
		expect(resetForm()).toEqual([["t", "basil"]]);
		expect(box("Basil")).toBeChecked();
		expect(box("Corn")).not.toBeChecked();
		expect(box("All toppings")).toBePartiallyChecked();
		// The native inputs must agree, or the next press is lost.
		await userEvent.click(box("Corn"));
		expect(onChange).toHaveBeenCalledExactlyOnceWith(["basil", "corn"]);
		onChange.mockClear();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={["basil"]} onChange={onChange} />
			</form>,
		);
		await userEvent.click(box("Corn"));
		await userEvent.click(box("Basil"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["t", "corn"]]);
		expect(box("Basil")).not.toBeChecked();
		expect(box("Corn")).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Toppings name="t" defaultValue={["basil"]} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(box("Corn"));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([
			["t", "basil"],
			["t", "corn"],
		]);
	});
});

describe("CheckboxGroup ref", () => {
	// React 18 warns when a callback ref returns a function, React 19 calls it
	// in place of a final null. A plain null works in both.
	it("clears a callback ref with null on unmount", () => {
		const ref = vi.fn();
		const { unmount } = render(<CheckboxGroup aria-label="t" ref={ref} />);
		expect(ref).toHaveBeenLastCalledWith(expect.any(HTMLElement));
		unmount();
		expect(ref).toHaveBeenLastCalledWith(null);
	});
});
