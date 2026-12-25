// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { TreeSelect, type TreeSelectNode } from "./tree-select.js";

const DATA: TreeSelectNode[] = [
	{
		value: "eng",
		label: "Engineering",
		children: [
			{ value: "web", label: "Web" },
			{ value: "infra", label: "Infra" },
			{ value: "old", label: "Mainframe", disabled: true },
		],
	},
	{ value: "sales", label: "Sales", children: [{ value: "emea", label: "EMEA" }] },
	{ value: "legal", label: "Legal" },
];

const trigger = () => screen.getByRole("combobox", { name: "Team" });
const item = (name: string) => screen.getByRole("treeitem", { name });

describe("TreeSelect", () => {
	it("is a closed combobox showing the selected label", () => {
		render(<TreeSelect aria-label="Team" data={DATA} defaultValue="web" />);
		expect(trigger()).toHaveTextContent("Web");
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
	});

	it("opens to the selection and picks one node", async () => {
		const onValueChange = vi.fn();
		render(
			<TreeSelect aria-label="Team" data={DATA} defaultValue="web" onValueChange={onValueChange} />,
		);
		await userEvent.click(trigger());
		expect(screen.getByRole("tree", { name: "Team" })).toBeInTheDocument();
		expect(item("Web")).toHaveFocus();
		expect(item("Web")).toHaveAttribute("aria-selected", "true");
		await userEvent.click(item("Infra"));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("infra");
		expect(trigger()).toHaveTextContent("Infra");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		expect(trigger()).toHaveFocus();
	});

	it("navigates the tree with the keyboard", async () => {
		const onValueChange = vi.fn();
		render(<TreeSelect aria-label="Team" data={DATA} onValueChange={onValueChange} />);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowDown}");
		expect(item("Engineering")).toHaveFocus();
		expect(item("Engineering")).toHaveAttribute("aria-expanded", "false");
		await userEvent.keyboard("{ArrowRight}");
		expect(item("Engineering")).toHaveAttribute("aria-expanded", "true");
		await userEvent.keyboard("{ArrowRight}{ArrowDown}");
		expect(item("Infra")).toHaveFocus();
		expect(item("Infra")).toHaveAttribute("aria-level", "2");
		await userEvent.keyboard("{ArrowUp}{ArrowLeft}");
		expect(item("Engineering")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(item("Engineering")).toHaveAttribute("aria-expanded", "false");
		await userEvent.keyboard("{End}");
		expect(item("Legal")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		expect(item("Engineering")).toHaveFocus();
		await userEvent.keyboard("s");
		expect(item("Sales")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("sales");
	});

	it("only opens branches with leavesOnly", async () => {
		const onValueChange = vi.fn();
		render(<TreeSelect aria-label="Team" data={DATA} leavesOnly onValueChange={onValueChange} />);
		await userEvent.click(trigger());
		await userEvent.click(item("Sales"));
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.click(item("EMEA"));
		expect(onValueChange).toHaveBeenCalledWith("emea");
	});

	it("opens a branch from its chevron without selecting it", async () => {
		const onValueChange = vi.fn();
		render(<TreeSelect aria-label="Team" data={DATA} onValueChange={onValueChange} />);
		await userEvent.click(trigger());
		const chevron = item("Sales").querySelector('[data-slot="toggle"]');
		if (!chevron) throw new Error("no chevron");
		await userEvent.click(chevron);
		expect(item("EMEA")).toBeInTheDocument();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("checks children with their parent and shows a mixed parent", async () => {
		const onValueChange = vi.fn();
		render(
			<TreeSelect
				multiple
				aria-label="Team"
				data={DATA}
				defaultValue={["legal"]}
				defaultExpanded={["eng"]}
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.click(trigger());
		expect(screen.getByRole("tree")).toHaveAttribute("aria-multiselectable", "true");
		await userEvent.click(item("Web"));
		expect(onValueChange).toHaveBeenLastCalledWith(["legal", "web"]);
		expect(item("Engineering")).toHaveAttribute("aria-checked", "mixed");
		await userEvent.click(item("Engineering"));
		// Mainframe is disabled, so the branch cannot become fully checked.
		expect(onValueChange).toHaveBeenLastCalledWith(["legal", "web", "infra"]);
		expect(item("Mainframe")).toHaveAttribute("aria-checked", "false");
		await userEvent.click(item("Engineering"));
		expect(onValueChange).toHaveBeenLastCalledWith(["legal"]);
		await userEvent.keyboard("{End}{ArrowUp} ");
		expect(onValueChange).toHaveBeenLastCalledWith(["legal", "emea"]);
		expect(item("Sales")).toHaveAttribute("aria-checked", "true");
		expect(trigger()).toHaveTextContent("2 selected");
	});

	it("does not select a disabled node", async () => {
		const onValueChange = vi.fn();
		render(
			<TreeSelect
				multiple
				aria-label="Team"
				data={DATA}
				defaultExpanded={["eng"]}
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Mainframe"));
		expect(item("Mainframe")).toHaveAttribute("aria-disabled", "true");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("follows a controlled value, and cannot open when disabled", async () => {
		const { rerender } = render(<TreeSelect aria-label="Team" data={DATA} value={null} />);
		await userEvent.click(trigger());
		await userEvent.click(item("Legal"));
		expect(trigger()).toHaveTextContent("Select…");
		rerender(<TreeSelect aria-label="Team" data={DATA} value="legal" disabled />);
		expect(trigger()).toHaveTextContent("Legal");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		await userEvent.click(trigger());
		expect(screen.queryByRole("tree")).not.toBeInTheDocument();
	});

	it("submits every value and blocks an empty required field", async () => {
		render(
			<form aria-label="f">
				<TreeSelect multiple aria-label="Team" data={DATA} name="team" required />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(form.checkValidity()).toBe(false);
		await userEvent.click(trigger());
		await userEvent.click(item("Engineering"));
		expect(new FormData(form).getAll("team")).toEqual(["web", "infra"]);
		expect(form.checkValidity()).toBe(true);
	});

	it("shows emptyText, and forwards ref and className", async () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(<TreeSelect ref={ref} aria-label="Team" data={[]} emptyText="No teams" className="custom" />);
		expect(ref.current).toBe(trigger());
		expect(ref.current).toHaveClass("custom");
		await userEvent.click(trigger());
		expect(screen.getByText("No teams")).toBeInTheDocument();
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
		return <TreeSelect aria-label="Team" name="t" data={DATA} value={value} onValueChange={handleChange} />;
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
				<TreeSelect
					multiple
					aria-label="Team"
					name="t"
					data={DATA}
					defaultValue={["legal"]}
					onValueChange={onChange}
				/>
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Engineering"));
		expect(trigger()).toHaveTextContent("3 selected");
		await userEvent.keyboard("{ArrowRight}");
		expect(item("Web")).toBeInTheDocument();
		onChange.mockClear();
		expect(resetForm()).toEqual([["t", "legal"]]);
		expect(trigger()).toHaveTextContent("Legal");
		await waitFor(() => expect(screen.queryByRole("tree")).not.toBeInTheDocument());
		await userEvent.click(trigger());
		expect(screen.queryByRole("treeitem", { name: "Web" })).not.toBeInTheDocument();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial="web" onChange={onChange} />
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Legal"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["t", "legal"]]);
		expect(trigger()).toHaveTextContent("Legal");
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

	it("drops a single value that is not in the tree from the text and the form", () => {
		render(
			<form aria-label="f">
				<TreeSelect aria-label="Team" name="v" required data={DATA} defaultValue="gone" />
			</form>,
		);
		expect(trigger()).toHaveTextContent("Select…");
		expect(new FormData(getForm()).getAll("v").filter(Boolean)).toEqual([]);
		expect(getForm().checkValidity()).toBe(false);
	});

	it("counts and submits only values in the tree with multiple", async () => {
		const onValueChange = vi.fn();
		render(
			<form aria-label="f">
				<TreeSelect
					multiple
					aria-label="Team"
					name="v"
					data={DATA}
					defaultValue={["gone", "legal", "web"]}
					onValueChange={onValueChange}
				/>
			</form>,
		);
		expect(trigger()).toHaveTextContent("2 selected");
		expect(new FormData(getForm()).getAll("v").sort()).toEqual(["legal", "web"]);
		await userEvent.click(trigger());
		await userEvent.click(item("Legal"));
		// The owner still decides what happens to a value this tree does not know.
		expect(onValueChange.mock.lastCall?.[0]).toContain("gone");
	});

	it("keeps the value when the reset is cancelled", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<TreeSelect aria-label="Team" name="v" data={DATA} />
			</form>,
		);
		await userEvent.click(trigger());
		await userEvent.click(item("Legal"));
		act(() => getForm().reset());
		expect(new FormData(getForm()).getAll("v")).toEqual(["legal"]);
	});
});

describe("data that loads while open", () => {
	it("focuses the empty text, then an option once they load", async () => {
		const { rerender } = render(<TreeSelect aria-label="Team" data={[]} emptyText="Nothing" />);
		await userEvent.click(trigger());
		expect(screen.getByText("Nothing")).toHaveFocus();
		rerender(<TreeSelect aria-label="Team" data={DATA} emptyText="Nothing" />);
		expect(item("Engineering")).toHaveFocus();
		expect(item("Engineering")).toHaveAttribute("tabindex", "0");
		await userEvent.keyboard("{ArrowDown}");
		expect(item("Sales")).toHaveFocus();
	});

	it("swaps Left and Right in right-to-left text", async () => {
		render(<TreeSelect aria-label="Team" data={DATA} />);
		await userEvent.click(trigger());
		screen.getByRole("tree").style.direction = "rtl";
		await userEvent.keyboard("{ArrowLeft}");
		expect(item("Engineering")).toHaveAttribute("aria-expanded", "true");
		await userEvent.keyboard("{ArrowRight}");
		expect(item("Engineering")).toHaveAttribute("aria-expanded", "false");
	});
});

describe("popup name", () => {
	it("comes from the label tied to the trigger", async () => {
		render(
			<>
				<label htmlFor="field">Office</label>
				<TreeSelect id="field" data={DATA} />
			</>,
		);
		await userEvent.click(screen.getByRole("combobox", { name: "Office" }));
		expect(screen.getByRole("tree", { name: "Office" })).toBeInTheDocument();
		expect(screen.getByRole("dialog", { name: "Office" })).toBeInTheDocument();
	});

	it("leaves out the trigger text when the label wraps it", async () => {
		render(
			<label>
				Office <TreeSelect data={DATA} />
			</label>,
		);
		await userEvent.click(screen.getByRole("combobox"));
		expect(screen.getByRole("tree", { name: "Office" })).toBeInTheDocument();
	});
});

describe("typed search", () => {
	const countries = ["United Arab Emirates", "United Kingdom", "United States"].map((name) => ({
		value: name,
		label: name,
	}));

	it("takes a space as part of the name, until another key ends the search", async () => {
		const onValueChange = vi.fn();
		render(<TreeSelect aria-label="Team" data={countries} onValueChange={onValueChange} />);
		await userEvent.click(trigger());
		await userEvent.keyboard("united s");
		expect(item("United States")).toHaveFocus();
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard("{ArrowUp} ");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("United Kingdom");
	});
});
