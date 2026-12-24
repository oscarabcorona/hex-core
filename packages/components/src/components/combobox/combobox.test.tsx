import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Combobox } from "./combobox.js";

const options = [
	{ value: "next", label: "Next.js" },
	{ value: "remix", label: "Remix" },
];

describe("Combobox a11y wiring", () => {
	it("forwards aria-label onto the trigger so role=combobox has an accessible name", () => {
		render(
			<Combobox
				options={options}
				placeholder="Pick one"
				aria-label="Framework"
			/>,
		);
		expect(
			screen.getByRole("combobox", { name: "Framework" }),
		).toBeInTheDocument();
	});

	it("forwards aria-labelledby onto the trigger", () => {
		render(
			<>
				<span id="label-id">Framework</span>
				<Combobox
					options={options}
					placeholder="Pick one"
					aria-labelledby="label-id"
				/>
			</>,
		);
		expect(
			screen.getByRole("combobox", { name: "Framework" }),
		).toBeInTheDocument();
	});

	it("sets aria-haspopup statically so the popup type is announced", () => {
		render(
			<Combobox
				options={options}
				placeholder="Pick one"
				aria-label="Framework"
			/>,
		);
		const trigger = screen.getByRole("combobox", { name: "Framework" });
		expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
	});

	it("only sets aria-controls when the popover is open (listbox is portal-mounted on open)", async () => {
		render(
			<Combobox
				options={options}
				placeholder="Pick one"
				aria-label="Framework"
			/>,
		);
		const trigger = screen.getByRole("combobox", { name: "Framework" });
		// Closed: pointing aria-controls at a non-existent id is invalid, so we drop it.
		expect(trigger).not.toHaveAttribute("aria-controls");
		expect(trigger).toHaveAttribute("aria-expanded", "false");

		await userEvent.click(trigger);

		expect(trigger).toHaveAttribute("aria-expanded", "true");
		expect(trigger).toHaveAttribute("aria-controls", screen.getByRole("listbox").id);
	});
});

const sameLabel = [
	{ value: "il", label: "Springfield" },
	{ value: "ma", label: "Springfield" },
	{ value: "", label: "Shelbyville" },
];
const open = async () => {
	await userEvent.click(screen.getByRole("combobox", { name: "City" }));
	return screen.getByRole("dialog", { name: "City" });
};

describe("Combobox list", () => {
	it("tells options with the same label apart", async () => {
		const onChange = vi.fn();
		render(<Combobox options={sameLabel} onChange={onChange} aria-label="City" />);
		await open();
		expect(screen.getAllByRole("option", { selected: true })).toHaveLength(1);
		await userEvent.keyboard("{ArrowDown}{Enter}");
		expect(onChange).toHaveBeenLastCalledWith("ma");
		await open();
		await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
		expect(onChange).toHaveBeenLastCalledWith("");
	});

	it("searches labels, not values", async () => {
		render(<Combobox options={sameLabel} aria-label="City" />);
		await open();
		await userEvent.keyboard("shelby");
		expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
			"Shelbyville",
		]);
		await userEvent.clear(screen.getByPlaceholderText("Search…"));
		await userEvent.keyboard("ma");
		// Only the message is left, as an option that can't be chosen.
		expect(screen.getByRole("option")).toHaveAttribute("aria-disabled", "true");
	});

	it("opens on the current option and marks it as checked", async () => {
		render(<Combobox options={sameLabel} value="ma" aria-label="City" />);
		await open();
		const checked = screen.getByRole("option", { checked: true });
		expect(checked).toBe(screen.getAllByRole("option")[1]);
		expect(checked).toHaveAttribute("aria-selected", "true");
	});

	it("names the popup after a visible label", async () => {
		render(
			<>
				<span id="city">City</span>
				<Combobox options={sameLabel} aria-labelledby="city" />
			</>,
		);
		expect(await open()).toBeInTheDocument();
	});
});
