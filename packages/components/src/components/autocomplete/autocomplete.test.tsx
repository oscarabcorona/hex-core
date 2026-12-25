// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "../dialog/dialog.js";
import { Autocomplete } from "./autocomplete.js";

const cities = ["Lima", "Lisbon", "London", "Oslo"];
const input = () => screen.getByRole("combobox", { name: "City" });
const optionNames = () => screen.getAllByRole("option").map((option) => option.textContent);

describe("Autocomplete", () => {
	it("filters suggestions while typing", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} />);
		expect(input()).toHaveAttribute("aria-expanded", "false");
		await userEvent.type(input(), "li");
		expect(input()).toHaveAttribute("aria-expanded", "true");
		expect(optionNames()).toEqual(["Lima", "Lisbon"]);
	});

	it("picks a suggestion with the keyboard", async () => {
		const onValueChange = vi.fn();
		const onSuggestionSelect = vi.fn();
		render(
			<Autocomplete
				aria-label="City"
				suggestions={cities}
				onValueChange={onValueChange}
				onSuggestionSelect={onSuggestionSelect}
			/>,
		);
		await userEvent.type(input(), "li{ArrowDown}{ArrowDown}{Enter}");
		expect(input()).toHaveValue("Lisbon");
		expect(onValueChange).toHaveBeenLastCalledWith("Lisbon");
		expect(onSuggestionSelect).toHaveBeenCalledExactlyOnceWith({ value: "Lisbon" });
		await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
	});

	it("stays open, with the keyboard in the input, when the list's padding is pressed", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} />);
		await userEvent.type(input(), "li");
		const popup = screen.getByRole("listbox").parentElement;
		if (!popup) throw new Error("The list has no popup");
		await userEvent.click(popup);
		expect(input()).toHaveFocus();
		expect(input()).toHaveAttribute("aria-expanded", "true");
	});

	it("closes when something outside is pressed, also when that hides the press from the page", async () => {
		render(
			<>
				<Autocomplete aria-label="City" suggestions={cities} />
				{/* Takes no focus, so only the press itself can close the list. */}
				<div onPointerDown={(event) => event.nativeEvent.stopPropagation()}>Next</div>
			</>,
		);
		await userEvent.type(input(), "li");
		expect(input()).toHaveAttribute("aria-expanded", "true");
		await userEvent.click(screen.getByText("Next"));
		expect(input()).toHaveAttribute("aria-expanded", "false");
	});

	it("picks a suggestion with the pointer", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} />);
		await userEvent.type(input(), "lo");
		await userEvent.click(screen.getByRole("option", { name: "London" }));
		expect(input()).toHaveValue("London");
	});

	it("accepts text that is not a suggestion, and closes the list", async () => {
		const onValueChange = vi.fn();
		render(<Autocomplete aria-label="City" suggestions={cities} onValueChange={onValueChange} />);
		await userEvent.type(input(), "Lyon");
		expect(onValueChange).toHaveBeenLastCalledWith("Lyon");
		expect(input()).toHaveAttribute("aria-expanded", "false");
		await userEvent.tab();
		expect(input()).toHaveValue("Lyon");
	});

	it("closes on Escape and keeps the text", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} />);
		await userEvent.type(input(), "li");
		await userEvent.keyboard("{Escape}");
		expect(input()).toHaveAttribute("aria-expanded", "false");
		expect(input()).toHaveValue("li");
	});

	it("shows emptyText when nothing matches", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} emptyText="No known city" />);
		await userEvent.type(input(), "zz");
		expect(await screen.findByText("No known city")).toBeInTheDocument();
	});

	it("can match the start only, or leave filtering to the caller", async () => {
		const { rerender } = render(
			<Autocomplete aria-label="City" suggestions={cities} filter="startsWith" />,
		);
		await userEvent.type(input(), "o");
		expect(optionNames()).toEqual(["Oslo"]);
		rerender(<Autocomplete aria-label="City" suggestions={cities} filter="none" />);
		expect(optionNames()).toEqual(cities);
	});

	it("opens on click only when asked", async () => {
		const { unmount } = render(<Autocomplete aria-label="City" suggestions={cities} />);
		await userEvent.click(input());
		expect(input()).toHaveAttribute("aria-expanded", "false");
		unmount();
		render(<Autocomplete aria-label="City" suggestions={cities} openOnClick />);
		await userEvent.click(input());
		expect(input()).toHaveAttribute("aria-expanded", "true");
	});

	it("highlights the first match with autoHighlight, so Enter picks it", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} autoHighlight />);
		await userEvent.type(input(), "lon{Enter}");
		expect(input()).toHaveValue("London");
	});

	it("shows descriptions and refuses disabled suggestions", async () => {
		const onSuggestionSelect = vi.fn();
		render(
			<Autocomplete
				aria-label="City"
				suggestions={[
					{ value: "Lima", description: "Peru" },
					{ value: "Lisbon", disabled: true },
				]}
				onSuggestionSelect={onSuggestionSelect}
			/>,
		);
		await userEvent.type(input(), "li");
		expect(screen.getByRole("option", { name: /Lima.*Peru/ })).toBeInTheDocument();
		expect(screen.getByRole("option", { name: "Lisbon" })).toHaveAttribute("aria-disabled", "true");
		await userEvent.click(screen.getByRole("option", { name: "Lisbon" }));
		expect(onSuggestionSelect).not.toHaveBeenCalled();
		expect(input()).toHaveValue("li");
	});

	it("clears the text with its button", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} defaultValue="Lima" />);
		await userEvent.click(screen.getByRole("button", { name: "Clear" }));
		expect(input()).toHaveValue("");
	});

	it("only changes a controlled value through its owner", async () => {
		const onValueChange = vi.fn();
		render(
			<Autocomplete
				aria-label="City"
				suggestions={cities}
				value="Li"
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.type(input(), "m");
		expect(onValueChange).toHaveBeenLastCalledWith("Lim");
		expect(input()).toHaveValue("Li");
	});

	it("submits the text, and honors disabled, required, ref and className", () => {
		const ref = createRef<HTMLInputElement>();
		const { container, rerender } = render(
			<form data-testid="form">
				<Autocomplete
					ref={ref}
					aria-label="City"
					name="city"
					suggestions={cities}
					defaultValue="Lyon"
					required
				/>
			</form>,
		);
		expect(new FormData(screen.getByTestId<HTMLFormElement>("form")).get("city")).toBe("Lyon");
		expect(ref.current).toBe(input());
		expect(input()).toBeRequired();
		rerender(<Autocomplete aria-label="City" suggestions={cities} disabled className="w-60" />);
		expect(input()).toBeDisabled();
		expect(container.firstElementChild).toHaveClass("w-60");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<Autocomplete
					form="reset-form"
					aria-label="City"
					name="city"
					suggestions={cities}
					defaultValue="Li"
					onValueChange={onValueChange}
				/>
			</>,
		);
		await userEvent.type(input(), "ma");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset", hidden: true }));
		expect(input()).toHaveValue("Li");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["city", "Li"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("closes an open list on a scripted reset", async () => {
		render(
			<form data-testid="form">
				<Autocomplete aria-label="City" suggestions={cities} />
			</form>,
		);
		await userEvent.type(input(), "li");
		expect(input()).toHaveAttribute("aria-expanded", "true");
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(input()).toHaveAttribute("aria-expanded", "false");
		expect(input()).toHaveValue("");
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Autocomplete aria-label="City" name="c" suggestions={cities} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(input(), "Rome");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["c", "Rome"]]);
	});
});

describe("clear button", () => {
	it("is not a Tab stop while the list is open", async () => {
		render(<Autocomplete aria-label="City" suggestions={cities} />);
		await userEvent.type(input(), "Li");
		const clear = screen.getByLabelText("Clear");
		expect(screen.getByRole("listbox")).toBeInTheDocument();
		expect(clear).toHaveAttribute("tabindex", "-1");
		await userEvent.keyboard("{Escape}");
		expect(clear).toHaveAttribute("tabindex", "0");
	});
});

describe("inside a Dialog", () => {
	const renderInDialog = () =>
		render(
			<Dialog defaultOpen>
				<DialogContent>
					<DialogTitle>Trip</DialogTitle>
					<DialogDescription>Where to</DialogDescription>
					<Autocomplete aria-label="City" suggestions={cities} />
				</DialogContent>
			</Dialog>,
		);

	it("picks with the pointer", async () => {
		renderInDialog();
		await userEvent.type(input(), "li");
		await userEvent.click(screen.getByRole("option", { name: "Lisbon" }));
		expect(input()).toHaveValue("Lisbon");
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("closes only the list with the first Escape, and keeps the text", async () => {
		renderInDialog();
		await userEvent.type(input(), "li{Escape}");
		await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
		expect(input()).toHaveValue("li");
		await userEvent.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});

describe("open list", () => {
	it("reports a pick once", async () => {
		const onValueChange = vi.fn();
		render(<Autocomplete aria-label="City" suggestions={cities} onValueChange={onValueChange} />);
		await userEvent.type(input(), "l");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("option", { name: "Lima" }));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("Lima");
	});

	it("closes when focus leaves or the page is pressed", async () => {
		render(
			<>
				<Autocomplete aria-label="City" suggestions={cities} />
				<button type="button">Next</button>
			</>,
		);
		await userEvent.type(input(), "l");
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
		expect(input()).toHaveAttribute("aria-expanded", "false");
		await userEvent.type(input(), "i");
		expect(input()).toHaveAttribute("aria-expanded", "true");
		await userEvent.click(document.body);
		expect(input()).toHaveAttribute("aria-expanded", "false");
	});

	it("cannot change a read-only field", async () => {
		const onValueChange = vi.fn();
		render(
			<Autocomplete
				aria-label="City"
				suggestions={cities}
				readOnly
				openOnClick
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.click(input());
		await userEvent.click(screen.getByRole("option", { name: "Lima" }));
		expect(onValueChange).not.toHaveBeenCalled();
		expect(input()).toHaveValue("");
	});
});
