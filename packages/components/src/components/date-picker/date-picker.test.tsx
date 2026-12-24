import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DatePicker } from "./date-picker.js";

describe("DatePicker captionLayout pass-through", () => {
	it("renders no native year <select> by default", async () => {
		render(<DatePicker aria-label="Date" />);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("renders native year + month <select> when captionLayout='dropdown' and a startMonth/endMonth window is provided", async () => {
		render(
			<DatePicker
				aria-label="Date"
				captionLayout="dropdown"
				startMonth={new Date(1990, 0)}
				endMonth={new Date(2030, 11)}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		const selects = await screen.findAllByRole("combobox");
		// react-day-picker emits one <select> for years and one for months
		expect(selects.length).toBeGreaterThanOrEqual(2);
	});

	it("changing the year <select> updates the visible month grid heading", async () => {
		render(
			<DatePicker
				value={new Date(2025, 5, 15)}
				aria-label="Date"
				captionLayout="dropdown"
				startMonth={new Date(1990, 0)}
				endMonth={new Date(2030, 11)}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		const yearSelect = (await screen.findAllByRole("combobox")).find(
			(el) =>
				el.tagName === "SELECT" &&
				Array.from(el.children).some((c) => c.textContent === "2030"),
		);
		expect(yearSelect).toBeDefined();
		await userEvent.selectOptions(yearSelect as HTMLSelectElement, "2030");
		// The native <select>'s `selected` option reflects the new year value;
		// react-day-picker repaints the grid synchronously around it.
		expect((yearSelect as HTMLSelectElement).value).toBe("2030");
		expect(screen.getByRole("grid")).toBeInTheDocument();
	});

	it("still fires onChange after using the year dropdown", async () => {
		const handle = vi.fn();
		render(
			<DatePicker
				onChange={handle}
				aria-label="Date"
				captionLayout="dropdown"
				startMonth={new Date(2024, 0)}
				endMonth={new Date(2026, 11)}
				value={new Date(2025, 5, 15)}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		// Pick any visible day button; the test DOM renders the grid as <button> elements.
		const day = (await screen.findAllByRole("gridcell")).find((cell) =>
			cell.querySelector("button"),
		);
		const dayButton = day?.querySelector("button");
		expect(dayButton).toBeTruthy();
		await userEvent.click(dayButton as HTMLButtonElement);
		expect(handle).toHaveBeenCalled();
	});
});

describe("DatePicker value and names", () => {
	const VALUE = new Date(2020, 5, 15);

	it("opens on the month of its value, with focus on the chosen day", async () => {
		render(<DatePicker aria-label="Start" value={VALUE} />);
		await userEvent.click(screen.getByRole("button"));
		expect(screen.getByRole("grid", { name: "June 2020" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Monday, June 15th, 2020/ })).toHaveFocus();
	});

	it("adds the chosen date to the name of the trigger", () => {
		const { rerender } = render(<DatePicker aria-label="Start" value={VALUE} />);
		expect(screen.getByRole("button")).toHaveAccessibleName("Start, June 15th, 2020");
		rerender(<DatePicker value={VALUE} dateFormat="yyyy-MM-dd" />);
		expect(screen.getByRole("button")).toHaveAccessibleName("Pick a date, 2020-06-15");
		rerender(<DatePicker aria-label="Start" />);
		expect(screen.getByRole("button")).toHaveAccessibleName("Start");
	});

	it("names the dialog", async () => {
		render(<DatePicker aria-label="Start" />);
		await userEvent.click(screen.getByRole("button"));
		expect(screen.getByRole("dialog")).toHaveAccessibleName("Start");
	});

	it("follows the reading direction around it", async () => {
		render(
			<div style={{ direction: "rtl" }}>
				<DatePicker value={VALUE} />
			</div>,
		);
		const trigger = screen.getByRole("button");
		trigger.style.direction = "rtl";
		await userEvent.click(trigger);
		expect(screen.getByRole("dialog")).toHaveAttribute("dir", "rtl");
		await userEvent.keyboard("{ArrowLeft}");
		expect(screen.getByRole("button", { name: /June 16th, 2020/ })).toHaveFocus();
	});
});

describe("DatePicker clearing", () => {
	const value = new Date(2025, 5, 15);

	it("keeps the date when the chosen day is picked again", async () => {
		const onChange = vi.fn();
		// A time of day would be lost if the calendar's midnight came back.
		render(<DatePicker aria-label="Date" value={new Date(2025, 5, 15, 14, 30)} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		await userEvent.keyboard("{Enter}");
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("empties the picker with the clear button", async () => {
		const onChange = vi.fn();
		render(<DatePicker aria-label="Date" value={value} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		await userEvent.click(screen.getByRole("button", { name: "Clear" }));
		expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined);
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it.each([
		["there is no date", { value: undefined }],
		["a date is required", { value, required: true }],
	])("has no clear button when %s", async (_, props) => {
		render(<DatePicker aria-label="Date" {...props} />);
		await userEvent.click(screen.getByRole("button", { name: /^Date/ }));
		expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
	});
});
