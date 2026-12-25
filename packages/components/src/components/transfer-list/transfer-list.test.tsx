// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { TransferList, type TransferListItem } from "./transfer-list.js";

const ITEMS: TransferListItem[] = [
	{ value: "a", label: "Apple" },
	{ value: "b", label: "Banana" },
	{ value: "c", label: "Cherry" },
	{ value: "d", label: "Date", disabled: true },
];

const button = (name: string) => screen.getByRole("button", { name });
/**
 * Read one of the lists.
 * @param name - The list's title
 * @returns The labels in it, in order
 */
function labelsIn(name: string): string[] {
	const list = screen.queryByRole("listbox", { name });
	return list ? within(list).getAllByRole("option").map((node) => node.textContent ?? "") : [];
}

describe("TransferList", () => {
	it("is a named group of two named lists", () => {
		render(<TransferList aria-label="Fruit" items={ITEMS} defaultValue={["b"]} />);
		expect(screen.getByRole("group", { name: "Fruit" })).toBeInTheDocument();
		expect(labelsIn("Available")).toEqual(["Apple", "Cherry", "Date"]);
		expect(labelsIn("Selected")).toEqual(["Banana"]);
	});

	it("moves the ticked items both ways and announces it", async () => {
		const onValueChange = vi.fn();
		render(<TransferList items={ITEMS} onValueChange={onValueChange} />);
		await userEvent.click(screen.getByRole("option", { name: "Cherry" }));
		await userEvent.click(screen.getByRole("option", { name: "Apple" }));
		await userEvent.click(button("Move selected to Selected"));
		// In list order, whatever the order of the clicks.
		expect(onValueChange).toHaveBeenLastCalledWith(["a", "c"]);
		expect(labelsIn("Selected")).toEqual(["Apple", "Cherry"]);
		expect(screen.getByText("2 items moved to Selected").closest("[aria-live=polite]")).not.toBeNull();
		await userEvent.click(screen.getByRole("option", { name: "Apple" }));
		await userEvent.click(button("Move selected to Available"));
		expect(onValueChange).toHaveBeenLastCalledWith(["c"]);
		expect(screen.getByText("1 item moved to Available")).toBeInTheDocument();
	});

	it("works with the keyboard and keeps focus on the button", async () => {
		render(<TransferList items={ITEMS} />);
		screen.getByRole("option", { name: "Apple" }).focus();
		await userEvent.keyboard("{ArrowDown} ");
		expect(screen.getByRole("option", { name: "Banana" })).toHaveAttribute("aria-selected", "true");
		const move = button("Move selected to Selected");
		move.focus();
		await userEvent.keyboard("{Enter}");
		expect(labelsIn("Selected")).toEqual(["Banana"]);
		expect(move).toHaveFocus();
		expect(move).toHaveAttribute("aria-disabled", "true");
	});

	it("moves everything that is not disabled", async () => {
		render(<TransferList items={ITEMS} />);
		await userEvent.click(button("Move all to Selected"));
		expect(labelsIn("Selected")).toEqual(["Apple", "Banana", "Cherry"]);
		expect(labelsIn("Available")).toEqual(["Date"]);
		await userEvent.click(button("Move all to Available"));
		expect(labelsIn("Selected")).toEqual([]);
		expect(screen.getByText("No items")).toBeInTheDocument();
	});

	it("does nothing when there is nothing to move", async () => {
		const onValueChange = vi.fn();
		render(<TransferList items={ITEMS} onValueChange={onValueChange} />);
		await userEvent.click(button("Move selected to Selected"));
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("searches, and limits select all and move all to the matches", async () => {
		render(<TransferList items={ITEMS} searchable />);
		await userEvent.type(screen.getByRole("searchbox", { name: "Search Available" }), "AN");
		expect(labelsIn("Available")).toEqual(["Banana"]);
		await userEvent.click(button("Move all to Selected"));
		expect(labelsIn("Selected")).toEqual(["Banana"]);
	});

	it("selects all with a mixed state in between", async () => {
		render(<TransferList items={ITEMS} />);
		const all = screen.getByRole("checkbox", { name: "Select all in Available" });
		await userEvent.click(screen.getByRole("option", { name: "Apple" }));
		expect(all).toBePartiallyChecked();
		await userEvent.click(all);
		expect(all).toBeChecked();
		expect(screen.getByRole("option", { name: "Cherry" })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("option", { name: "Date" })).toHaveAttribute("aria-selected", "false");
		await userEvent.click(all);
		expect(all).not.toBeChecked();
		expect(screen.getByRole("option", { name: "Cherry" })).toHaveAttribute("aria-selected", "false");
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<TransferList items={ITEMS} value={["a"]} />);
		await userEvent.click(button("Move all to Selected"));
		expect(labelsIn("Selected")).toEqual(["Apple"]);
		rerender(<TransferList items={ITEMS} value={["c", "a"]} />);
		expect(labelsIn("Selected")).toEqual(["Cherry", "Apple"]);
	});

	it("is inert when disabled", () => {
		render(<TransferList items={ITEMS} disabled searchable />);
		for (const node of screen.getAllByRole("button")) expect(node).toBeDisabled();
		expect(screen.getByRole("searchbox", { name: "Search Selected" })).toBeDisabled();
		expect(screen.getByRole("checkbox", { name: "Select all in Available" })).toBeDisabled();
	});

	it("submits the second list, and forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<form aria-label="f">
				<TransferList
					ref={ref}
					aria-label="Fruit"
					items={ITEMS}
					name="fruit"
					defaultValue={["c", "a"]}
					className="custom"
				/>
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).getAll("fruit")).toEqual(["c", "a"]);
		expect(ref.current).toBe(screen.getByRole("group", { name: "Fruit" }));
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
		return <TransferList items={ITEMS} name="i" value={value} onValueChange={handleChange} />;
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
				<TransferList items={ITEMS} name="i" searchable defaultValue={["a"]} onValueChange={onChange} />
			</form>,
		);
		await userEvent.click(button("Move all to Available"));
		expect(labelsIn("Selected")).toEqual([]);
		await userEvent.click(screen.getByRole("option", { name: "Banana" }));
		await userEvent.type(screen.getByRole("searchbox", { name: "Search Available" }), "ban");
		onChange.mockClear();
		expect(resetForm()).toEqual([["i", "a"]]);
		expect(labelsIn("Selected")).toEqual(["Apple"]);
		expect(labelsIn("Available")).toEqual(["Banana", "Cherry", "Date"]);
		expect(screen.getByRole("searchbox", { name: "Search Available" })).toHaveValue("");
		expect(screen.getByRole("option", { name: "Banana" })).toHaveAttribute("aria-selected", "false");
		expect(button("Move selected to Selected")).toHaveAttribute("aria-disabled", "true");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={["a"]} onChange={onChange} />
			</form>,
		);
		await userEvent.click(button("Move all to Available"));
		await userEvent.click(button("Move all to Selected"));
		onChange.mockClear();
		expect(resetForm()).toEqual([
			["i", "a"],
			["i", "b"],
			["i", "c"],
		]);
		expect(labelsIn("Selected")).toEqual(["Apple", "Banana", "Cherry"]);
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<TransferList name="t" items={[{ value: "a", label: "A" }]} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("option", { name: "A" }));
		await userEvent.click(button("Move selected to Selected"));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["t", "a"]]);
	});
});

describe("in a form", () => {
	it("does not submit it with Enter in a search box", async () => {
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<TransferList searchable items={ITEMS} />
				<button type="submit">Save</button>
			</form>,
		);
		await userEvent.type(screen.getByRole("searchbox", { name: "Search Available" }), "a{Enter}");
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("submits only values that are in items", () => {
		render(
			<form aria-label="f">
				<TransferList name="x" items={ITEMS} defaultValue={["a", "gone"]} />
			</form>,
		);
		expect(new FormData(screen.getByRole<HTMLFormElement>("form")).getAll("x")).toEqual(["a"]);
	});
});

describe("announcements", () => {
	it("puts equal messages in a new element, so each move is read out", async () => {
		render(<TransferList items={ITEMS} />);
		const move = async (name: string) => {
			await userEvent.click(screen.getByRole("option", { name }));
			await userEvent.click(button("Move selected to Selected"));
			return screen.getByText("1 item moved to Selected");
		};
		const first = await move("Apple");
		expect(await move("Cherry")).not.toBe(first);
	});
});
