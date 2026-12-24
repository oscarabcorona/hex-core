// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cascader, type CascaderOption } from "./cascader.js";

const OPTIONS: CascaderOption[] = [
	{
		value: "es",
		label: "Spain",
		children: [
			{ value: "mad", label: "Madrid" },
			{ value: "cat", label: "Catalonia", children: [{ value: "bcn", label: "Barcelona" }] },
		],
	},
	{ value: "fr", label: "France", disabled: true, children: [{ value: "par", label: "Paris" }] },
	{ value: "it", label: "Italy", children: [{ value: "rom", label: "Rome" }] },
	{ value: "va", label: "Vatican City" },
];

const trigger = () => screen.getByRole("combobox", { name: "Place" });
const item = (name: string) => screen.getByRole("treeitem", { name });

describe("Cascader", () => {
	it("is a closed combobox showing the selected path", () => {
		render(<Cascader aria-label="Place" options={OPTIONS} defaultValue={["es", "cat", "bcn"]} />);
		expect(trigger()).toHaveTextContent("Spain / Catalonia / Barcelona");
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByRole("tree")).not.toBeInTheDocument();
	});

	it("opens a column per level by click and returns the path", async () => {
		const onValueChange = vi.fn();
		render(<Cascader aria-label="Place" options={OPTIONS} onValueChange={onValueChange} />);
		expect(trigger()).toHaveTextContent("Select…");
		await userEvent.click(trigger());
		expect(screen.getByRole("tree", { name: "Place" })).toBeInTheDocument();
		await userEvent.click(item("Italy"));
		expect(onValueChange).not.toHaveBeenCalled();
		expect(item("Rome")).toHaveAttribute("aria-level", "2");
		await userEvent.click(item("Rome"));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
			["it", "rom"],
			[OPTIONS[2], { value: "rom", label: "Rome" }],
		);
		expect(trigger()).toHaveTextContent("Italy / Rome");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		expect(trigger()).toHaveFocus();
	});

	it("works across columns with the keyboard", async () => {
		const onValueChange = vi.fn();
		render(<Cascader aria-label="Place" options={OPTIONS} onValueChange={onValueChange} />);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowDown}");
		expect(item("Spain")).toHaveFocus();
		expect(item("Spain")).toHaveAttribute("aria-expanded", "true");
		// France is disabled, so Down goes to Italy.
		await userEvent.keyboard("{ArrowDown}");
		expect(item("Italy")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}{ArrowRight}");
		expect(item("Madrid")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}{ArrowRight}");
		expect(item("Barcelona")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(item("Catalonia")).toHaveFocus();
		await userEvent.keyboard("{Enter}{Enter}");
		expect(onValueChange.mock.calls[0]?.[0]).toEqual(["es", "cat", "bcn"]);
	});

	it("jumps with Home, End and typed letters", async () => {
		render(<Cascader aria-label="Place" options={OPTIONS} />);
		await userEvent.click(trigger());
		await userEvent.keyboard("{End}");
		expect(item("Vatican City")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		expect(item("Spain")).toHaveFocus();
		await userEvent.keyboard("i");
		expect(item("Italy")).toHaveFocus();
	});

	it("closes with Escape and gives focus back", async () => {
		const onValueChange = vi.fn();
		render(<Cascader aria-label="Place" options={OPTIONS} onValueChange={onValueChange} />);
		await userEvent.click(trigger());
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		expect(trigger()).toHaveFocus();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("opens at the current selection", async () => {
		render(<Cascader aria-label="Place" options={OPTIONS} defaultValue={["it", "rom"]} />);
		await userEvent.click(trigger());
		expect(item("Rome")).toHaveFocus();
		expect(item("Rome")).toHaveAttribute("aria-selected", "true");
		expect(item("Italy")).toHaveAttribute("aria-selected", "false");
	});

	it("selects a parent only with selectParents", async () => {
		const onValueChange = vi.fn();
		render(
			<Cascader aria-label="Place" options={OPTIONS} selectParents onValueChange={onValueChange} />,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Italy"));
		expect(onValueChange.mock.calls[0]?.[0]).toEqual(["it"]);
		expect(screen.getByRole("tree")).toBeInTheDocument();
	});

	it("ignores disabled options and a disabled control", async () => {
		const { rerender } = render(<Cascader aria-label="Place" options={OPTIONS} />);
		await userEvent.click(trigger());
		await userEvent.click(item("France"));
		expect(screen.queryByRole("treeitem", { name: "Paris" })).not.toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		rerender(<Cascader aria-label="Place" options={OPTIONS} disabled />);
		await userEvent.click(trigger());
		expect(trigger()).toBeDisabled();
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<Cascader aria-label="Place" options={OPTIONS} value={[]} />);
		await userEvent.click(trigger());
		await userEvent.click(item("Vatican City"));
		expect(trigger()).toHaveTextContent("Select…");
		rerender(<Cascader aria-label="Place" options={OPTIONS} value={["va"]} />);
		expect(trigger()).toHaveTextContent("Vatican City");
	});

	it("submits one entry per level and blocks an empty required field", async () => {
		render(
			<form aria-label="f">
				<Cascader aria-label="Place" options={OPTIONS} name="place" required />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(form.checkValidity()).toBe(false);
		await userEvent.click(trigger());
		await userEvent.click(item("Italy"));
		await userEvent.click(item("Rome"));
		expect(new FormData(form).getAll("place")).toEqual(["it", "rom"]);
		expect(form.checkValidity()).toBe(true);
	});

	it("shows emptyText, and forwards ref, id and className", async () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(
			<>
				<label htmlFor="place">Place</label>
				<Cascader ref={ref} id="place" options={[]} emptyText="Nothing here" className="custom" />
			</>,
		);
		expect(ref.current).toBe(trigger());
		expect(ref.current).toHaveClass("custom");
		await userEvent.click(trigger());
		expect(screen.getByText("Nothing here")).toBeInTheDocument();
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
		return <Cascader aria-label="Place" name="p" options={OPTIONS} value={value} onValueChange={handleChange} />;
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
				<Cascader
					aria-label="Place"
					name="p"
					options={OPTIONS}
					defaultValue={["it", "rom"]}
					onValueChange={onChange}
				/>
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Vatican City"));
		expect(trigger()).toHaveTextContent("Vatican City");
		await userEvent.click(trigger());
		expect(screen.getByRole("tree")).toBeInTheDocument();
		onChange.mockClear();
		expect(resetForm()).toEqual([
			["p", "it"],
			["p", "rom"],
		]);
		expect(trigger()).toHaveTextContent("Italy / Rome");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={["it", "rom"]} onChange={onChange} />
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Vatican City"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["p", "va"]]);
		expect(trigger()).toHaveTextContent("Vatican City");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("values that are gone", () => {
	/**
	 * Find the form.
	 * @returns The form; throws when it is missing
	 */
	function getForm(): HTMLFormElement {
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		return form;
	}

	it("drops a path that no longer resolves from the text and the form", () => {
		const { rerender } = render(
			<form aria-label="f">
				<Cascader aria-label="Place" name="v" required options={OPTIONS} defaultValue={["it", "rom"]} />
			</form>,
		);
		expect(new FormData(getForm()).getAll("v")).toEqual(["it", "rom"]);
		rerender(
			<form aria-label="f">
				<Cascader
					aria-label="Place"
					name="v"
					required
					options={[{ value: "it", label: "Italy", children: [{ value: "mil", label: "Milan" }] }]}
				/>
			</form>,
		);
		expect(trigger()).toHaveTextContent("Select…");
		expect(new FormData(getForm()).getAll("v").filter(Boolean)).toEqual([]);
		expect(getForm().checkValidity()).toBe(false);
	});

	it("keeps the value when the reset is cancelled", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Cascader aria-label="Place" name="v" options={OPTIONS} />
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Vatican City"));
		act(() => getForm().reset());
		expect(new FormData(getForm()).getAll("v")).toEqual(["va"]);
	});
});

describe("options that load while open", () => {
	it("focuses the empty text, then an option once they load", async () => {
		const { rerender } = render(<Cascader aria-label="Place" options={[]} emptyText="Nothing" />);
		await userEvent.click(trigger());
		expect(screen.getByText("Nothing")).toHaveFocus();
		rerender(<Cascader aria-label="Place" options={OPTIONS} emptyText="Nothing" />);
		expect(item("Spain")).toHaveFocus();
		expect(item("Spain")).toHaveAttribute("tabindex", "0");
		await userEvent.keyboard("{ArrowDown}");
		expect(item("Italy")).toHaveFocus();
	});

	it("swaps Left and Right between columns in right-to-left text", async () => {
		render(<Cascader aria-label="Place" options={OPTIONS} />);
		await userEvent.click(trigger());
		screen.getByRole("tree").style.direction = "rtl";
		await userEvent.keyboard("{ArrowLeft}");
		expect(item("Madrid")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(item("Spain")).toHaveFocus();
	});
});

describe("popup name", () => {
	it("comes from the label tied to the trigger", async () => {
		render(
			<>
				<label htmlFor="field">Office</label>
				<Cascader id="field" options={OPTIONS} />
			</>,
		);
		await userEvent.click(screen.getByRole("combobox", { name: "Office" }));
		expect(screen.getByRole("tree", { name: "Office" })).toBeInTheDocument();
		expect(screen.getByRole("dialog", { name: "Office" })).toBeInTheDocument();
	});

	it("leaves out the trigger text when the label wraps it", async () => {
		render(
			<label>
				Office <Cascader options={OPTIONS} />
			</label>,
		);
		await userEvent.click(screen.getByRole("combobox"));
		expect(screen.getByRole("tree", { name: "Office" })).toBeInTheDocument();
	});
});

describe("narrow screens", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("scrolls the popup to the focused column on open and with the keyboard", async () => {
		// Columns of 160 pixels in a popup of 340, as on a phone.
		const isColumn = (element: Element) => element.getAttribute("role") === "group";
		vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(160);
		vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (
			this: HTMLElement,
		) {
			return isColumn(this) ? 160 * [...(this.parentElement?.children ?? [])].indexOf(this) : 0;
		});
		vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
			return isColumn(this) ? 160 : 340;
		});
		render(<Cascader aria-label="Place" options={OPTIONS} defaultValue={["es", "cat", "bcn"]} />);
		await userEvent.click(trigger());
		const popup = screen.getByRole("dialog");
		expect(item("Barcelona")).toHaveFocus();
		expect(popup.scrollLeft).toBe(140);
		await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
		expect(popup.scrollLeft).toBe(0);
		await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowRight}");
		expect(item("Barcelona")).toHaveFocus();
		expect(popup.scrollLeft).toBe(140);
	});
});

describe("typed search", () => {
	const countries = ["United Arab Emirates", "United Kingdom", "United States"].map((name) => ({
		value: name,
		label: name,
	}));

	it("takes a space as part of the name, until another key ends the search", async () => {
		const onValueChange = vi.fn();
		render(<Cascader aria-label="Place" options={countries} onValueChange={onValueChange} />);
		await userEvent.click(trigger());
		await userEvent.keyboard("united s");
		expect(item("United States")).toHaveFocus();
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard("{ArrowUp} ");
		expect(onValueChange.mock.lastCall?.[0]).toEqual(["United Kingdom"]);
	});
});

describe("a selected option that is now disabled", () => {
	const letters = ["A", "B", "C", "D"].map((name) => ({
		value: name,
		label: name,
		disabled: name === "B",
	}));

	it.each([
		["ArrowUp", "A"],
		["ArrowDown", "C"],
	])("%s goes to its neighbor %s", async (key, neighbor) => {
		render(<Cascader aria-label="Place" options={letters} defaultValue={["B"]} />);
		await userEvent.click(trigger());
		expect(item("B")).toHaveFocus();
		await userEvent.keyboard(`{${key}}`);
		expect(item(neighbor)).toHaveFocus();
	});
});
