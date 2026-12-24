// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Listbox, ListboxGroup, ListboxItem } from "./listbox.js";

const OPTIONS = (
	<>
		<ListboxGroup label="Fruit">
			<ListboxItem value="apple">Apple</ListboxItem>
			<ListboxItem value="banana">Banana</ListboxItem>
		</ListboxGroup>
		<ListboxGroup label="Vegetables">
			<ListboxItem value="carrot">Carrot</ListboxItem>
			<ListboxItem value="daikon">Daikon</ListboxItem>
		</ListboxGroup>
	</>
);

const option = (name: string) => screen.getByRole("option", { name });

describe("Listbox", () => {
	it("is a named listbox with labelled groups and a selected option", () => {
		render(
			<Listbox aria-label="Food" defaultValue="banana">
				{OPTIONS}
			</Listbox>,
		);
		expect(screen.getByRole("listbox", { name: "Food" })).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Vegetables" })).toContainElement(option("Carrot"));
		expect(option("Banana")).toHaveAttribute("aria-selected", "true");
		expect(option("Apple")).toHaveAttribute("aria-selected", "false");
	});

	it("selects one option at a time by click", async () => {
		const onValueChange = vi.fn();
		render(
			<Listbox aria-label="Food" defaultValue="banana" onValueChange={onValueChange}>
				{OPTIONS}
			</Listbox>,
		);
		await userEvent.click(option("Carrot"));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("carrot");
		expect(option("Carrot")).toHaveAttribute("aria-selected", "true");
		expect(option("Banana")).toHaveAttribute("aria-selected", "false");
	});

	it("moves with the arrows, Home and End, and selects with Enter and Space", async () => {
		const onValueChange = vi.fn();
		render(
			<Listbox aria-label="Food" onValueChange={onValueChange}>
				{OPTIONS}
			</Listbox>,
		);
		await userEvent.tab();
		expect(option("Apple")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		expect(option("Carrot")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("carrot");
		await userEvent.keyboard("{ArrowUp}");
		expect(option("Banana")).toHaveFocus();
		await userEvent.keyboard("{End}");
		expect(option("Daikon")).toHaveFocus();
		await userEvent.keyboard("{Home} ");
		expect(onValueChange).toHaveBeenLastCalledWith("apple");
	});

	it("moves to the option that starts with the typed letter", async () => {
		render(<Listbox aria-label="Food">{OPTIONS}</Listbox>);
		await userEvent.tab();
		await userEvent.keyboard("d");
		expect(option("Daikon")).toHaveFocus();
	});

	it("toggles several options when multiple", async () => {
		const onValueChange = vi.fn();
		render(
			<Listbox multiple aria-label="Food" defaultValue={["apple"]} onValueChange={onValueChange}>
				{OPTIONS}
			</Listbox>,
		);
		expect(screen.getByRole("listbox")).toHaveAttribute("aria-multiselectable", "true");
		await userEvent.click(option("Carrot"));
		expect(onValueChange).toHaveBeenLastCalledWith(["apple", "carrot"]);
		await userEvent.click(option("Apple"));
		expect(onValueChange).toHaveBeenLastCalledWith(["carrot"]);
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(
			<Listbox aria-label="Food" value="apple">
				{OPTIONS}
			</Listbox>,
		);
		await userEvent.click(option("Carrot"));
		expect(option("Apple")).toHaveAttribute("aria-selected", "true");
		rerender(
			<Listbox aria-label="Food" value={null}>
				{OPTIONS}
			</Listbox>,
		);
		expect(option("Apple")).toHaveAttribute("aria-selected", "false");
	});

	it("ignores disabled options and a disabled list", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(
			<Listbox aria-label="Food" onValueChange={onValueChange}>
				<ListboxItem value="a" disabled>
					A
				</ListboxItem>
			</Listbox>,
		);
		await userEvent.click(option("A"));
		rerender(
			<Listbox aria-label="Food" disabled onValueChange={onValueChange}>
				<ListboxItem value="a">A</ListboxItem>
			</Listbox>,
		);
		await userEvent.click(option("A"));
		expect(option("A")).toHaveAttribute("aria-disabled", "true");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("submits every selected value", () => {
		render(
			<form aria-label="f">
				<Listbox multiple required aria-label="Food" name="food" defaultValue={["apple", "daikon"]}>
					{OPTIONS}
				</Listbox>
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).getAll("food")).toEqual(["apple", "daikon"]);
		expect(screen.getByRole("listbox")).toHaveAttribute("aria-required", "true");
	});

	it("forwards refs and className", () => {
		const list = React.createRef<HTMLDivElement>();
		const item = React.createRef<HTMLElement>();
		render(
			<Listbox ref={list} aria-label="Food" className="custom">
				<ListboxItem ref={item} value="a">
					A
				</ListboxItem>
			</Listbox>,
		);
		expect(list.current).toBe(screen.getByRole("listbox"));
		expect(list.current).toHaveClass("custom");
		expect(item.current).toBe(option("A"));
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: string | null; onChange: (value: string | null) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: string | null) => {
			setValue(next);
			onChange(next);
		};
		return (
			<Listbox aria-label="Food" name="food" value={value} onValueChange={handleChange}>
			{OPTIONS}
		</Listbox>
		);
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
				<Listbox aria-label="Food" name="food" defaultValue="apple" onValueChange={onChange}>
					{OPTIONS}
				</Listbox>
			</form>,
		);
		await userEvent.click(option("Carrot"));
		expect(onChange).toHaveBeenCalledWith("carrot");
		onChange.mockClear();
		expect(resetForm()).toEqual([["food", "apple"]]);
		expect(option("Apple")).toHaveAttribute("aria-selected", "true");
		expect(option("Carrot")).toHaveAttribute("aria-selected", "false");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial="apple" onChange={onChange} />
			</form>,
		);
		await userEvent.click(option("Carrot"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["food", "carrot"]]);
		expect(option("Carrot")).toHaveAttribute("aria-selected", "true");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Listbox aria-label="Fruit" name="l" defaultValue="a">
					<ListboxItem value="a">A</ListboxItem>
					<ListboxItem value="b">B</ListboxItem>
				</Listbox>
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(option("B"));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["l", "b"]]);
	});
});

describe("Listbox ref", () => {
	// React 18 warns when a callback ref returns a function, React 19 calls it
	// in place of a final null. A plain null works in both.
	it("clears a callback ref with null on unmount", () => {
		const ref = vi.fn();
		const { unmount } = render(<Listbox aria-label="t" ref={ref} />);
		expect(ref).toHaveBeenLastCalledWith(expect.any(HTMLElement));
		unmount();
		expect(ref).toHaveBeenLastCalledWith(null);
	});
});

it("marks the highlighted option with system colors in forced colors", () => {
	render(
		<Listbox aria-label="Fruit">
			<ListboxItem value="apple">Apple</ListboxItem>
		</Listbox>,
	);
	expect(screen.getByRole("option")).toHaveClass(
		"forced-colors:data-[highlighted]:bg-[Highlight]",
	);
});
