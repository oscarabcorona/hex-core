// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	SegmentedControl,
	SegmentedControlItem,
	type SegmentedControlProps,
} from "./segmented-control.js";

/**
 * A ready-made example shared by the tests.
 * @returns The control
 */
function Range(props: SegmentedControlProps) {
	return (
		<SegmentedControl aria-label="Range" {...props}>
			<SegmentedControlItem value="day">Day</SegmentedControlItem>
			<SegmentedControlItem value="week">Week</SegmentedControlItem>
			<SegmentedControlItem value="month">Month</SegmentedControlItem>
		</SegmentedControl>
	);
}

describe("SegmentedControl", () => {
	it("is a named radio group with one named radio per segment", () => {
		render(<Range defaultValue="week" />);
		expect(screen.getByRole("radiogroup", { name: "Range" })).toBeInTheDocument();
		expect(screen.getAllByRole("radio")).toHaveLength(3);
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
	});

	it("selects on click and reports the value when uncontrolled", async () => {
		const onValueChange = vi.fn();
		render(<Range defaultValue="day" onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Month"));
		expect(screen.getByRole("radio", { name: "Month" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Day" })).not.toBeChecked();
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("month");
	});

	it("keeps the controlled value until the owner changes it", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<Range value="day" onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Week"));
		expect(onValueChange).toHaveBeenCalledWith("week");
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
		rerender(<Range value="week" onValueChange={onValueChange} />);
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
	});

	it("moves with the arrow keys and wraps", async () => {
		render(<Range defaultValue="week" />);
		await userEvent.tab();
		expect(screen.getByRole("radio", { name: "Week" })).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Month" })).toBeChecked();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
		await userEvent.keyboard("{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "Month" })).toBeChecked();
	});

	it("ignores input when disabled, as a group or per segment", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<Range disabled onValueChange={onValueChange} />);
		await userEvent.click(screen.getByText("Week"));
		rerender(
			<SegmentedControl aria-label="Range" onValueChange={onValueChange}>
				<SegmentedControlItem value="day" disabled>
					Day
				</SegmentedControlItem>
				<SegmentedControlItem value="week">Week</SegmentedControlItem>
			</SegmentedControl>,
		);
		await userEvent.click(screen.getByText("Day"));
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.click(screen.getByText("Week"));
		expect(onValueChange).toHaveBeenCalledWith("week");
	});

	it("submits under its name, and stays out of the form without one", () => {
		render(
			<form aria-label="f">
				<Range name="range" defaultValue="week" />
				<Range defaultValue="day" />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect([...new FormData(form).entries()]).toEqual([["range", "week"]]);
	});

	it("returns to the default value on form reset", async () => {
		render(
			<form aria-label="f">
				<Range name="range" defaultValue="week" />
			</form>,
		);
		await userEvent.click(screen.getByText("Day"));
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
		fireEvent.reset(screen.getByRole("form"));
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
	});

	it("marks every radio required", () => {
		render(<Range required />);
		expect(screen.getByRole("radiogroup")).toBeRequired();
		expect(screen.getByRole("radio", { name: "Day" })).toBeRequired();
	});

	it("slides the indicator to the measured segment", async () => {
		const left = vi
			.spyOn(HTMLElement.prototype, "offsetLeft", "get")
			.mockImplementation(function (this: HTMLElement) {
				return this.textContent === "Month" ? 120 : 0;
			});
		const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(60);
		const { container } = render(<Range defaultValue="day" />);
		const indicator = container.querySelector('[data-slot="indicator"]');
		expect(indicator).toHaveStyle({ transform: "translateX(0px)", width: "60px" });
		await userEvent.click(screen.getByText("Month"));
		expect(indicator).toHaveStyle({ transform: "translateX(120px)" });
		left.mockRestore();
		width.mockRestore();
	});

	it("names an icon-only segment, forwards refs and merges className", () => {
		const root = React.createRef<HTMLDivElement>();
		const item = React.createRef<HTMLLabelElement>();
		render(
			<SegmentedControl ref={root} aria-label="View" className="custom">
				<SegmentedControlItem ref={item} value="grid" aria-label="Grid">
					<svg aria-hidden="true" />
				</SegmentedControlItem>
			</SegmentedControl>,
		);
		expect(screen.getByRole("radio", { name: "Grid" })).toBeInTheDocument();
		expect(root.current).toBe(screen.getByRole("radiogroup"));
		expect(root.current).toHaveClass("custom");
		expect(item.current).toBeInstanceOf(HTMLLabelElement);
	});

	it("throws a clear error for a segment outside the control", () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => render(<SegmentedControlItem value="a">A</SegmentedControlItem>)).toThrow(
			/inside SegmentedControl/,
		);
		spy.mockRestore();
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
		return <Range name="range" value={value} onValueChange={handleChange} />;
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
				<Range name="range" defaultValue="week" onValueChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByText("Day"));
		expect(onChange).toHaveBeenCalledWith("day");
		onChange.mockClear();
		expect(resetForm()).toEqual([["range", "week"]]);
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial="week" onChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByText("Day"));
		onChange.mockClear();
		expect(resetForm()).toEqual([["range", "day"]]);
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Range name="r" defaultValue="day" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "Week" }));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["r", "week"]]);
	});
});

describe("right to left", () => {
	it("moves to the next item with the left arrow and back with the right", async () => {
		render(
			<div dir="rtl" style={{ direction: "rtl" }}>
				<Range defaultValue="day" />
			</div>,
		);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Week" })).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
	});
});

describe("SegmentedControl in forced colors", () => {
	it("marks the selected segment and the focused one with system colors", () => {
		render(
			<SegmentedControl aria-label="Range" defaultValue="day">
				<SegmentedControlItem value="day">Day</SegmentedControlItem>
			</SegmentedControl>,
		);
		expect(screen.getByRole("radio").closest("label")).toHaveClass(
			"forced-colors:data-[state=checked]:bg-[Highlight]",
			"forced-colors:has-[:focus-visible]:[outline:2px_solid_CanvasText]",
		);
	});
});

describe("SegmentedControl going from controlled to uncontrolled", () => {
	it("keeps its own state once the value is gone", async () => {
		const { rerender } = render(<Range value="day" />);
		rerender(<Range defaultValue="day" />);
		await userEvent.click(screen.getByRole("radio", { name: "Week" }));
		expect(screen.getByRole("radio", { name: "Week" })).toBeChecked();
	});
});
