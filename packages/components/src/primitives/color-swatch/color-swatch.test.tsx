// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	ColorSwatch,
	ColorSwatchGroup,
	type ColorSwatchGroupProps,
	ColorSwatchItem,
} from "./color-swatch.js";

const Colors = (props: Omit<ColorSwatchGroupProps, "children">) => (
	<ColorSwatchGroup aria-label="Label color" {...props}>
		<ColorSwatchItem value="red" color="rgb(255, 0, 0)" label="Red" />
		<ColorSwatchItem value="white" color="rgb(255, 255, 255)" label="White" />
		<ColorSwatchItem value="black" color="rgb(0, 0, 0)" label="Black" />
	</ColorSwatchGroup>
);
const radio = (name: string) => screen.getByRole("radio", { name });

describe("ColorSwatch", () => {
	it("is an image named after the color and painted with it", () => {
		const ref = React.createRef<HTMLSpanElement>();
		render(<ColorSwatch ref={ref} className="custom" color="rgb(255, 0, 0)" label="Red" />);
		const swatch = screen.getByRole("img", { name: "Red" });
		expect(swatch).toHaveStyle({ backgroundColor: "rgb(255, 0, 0)" });
		expect(ref.current).toBe(swatch);
		expect(swatch).toHaveClass("custom");
	});
});

describe("ColorSwatchGroup", () => {
	it("is a named radio group whose items carry color names", () => {
		render(<Colors defaultValue="white" />);
		expect(screen.getByRole("radiogroup", { name: "Label color" })).toBeInTheDocument();
		expect(screen.getAllByRole("radio")).toHaveLength(3);
		expect(radio("White")).toBeChecked();
	});

	it("selects by click and by arrow keys, wrapping at the end", async () => {
		const onValueChange = vi.fn();
		render(<Colors defaultValue="red" onValueChange={onValueChange} />);
		await userEvent.click(radio("White"));
		expect(radio("White")).toBeChecked();
		await userEvent.keyboard("{ArrowRight}");
		expect(radio("Black")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(radio("Red")).toBeChecked();
		await userEvent.keyboard("{ArrowLeft}");
		expect(onValueChange.mock.calls.flat()).toEqual(["white", "black", "red", "black"]);
	});

	it("follows a controlled value", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<Colors value="red" onValueChange={onValueChange} />);
		await userEvent.click(radio("Black"));
		expect(onValueChange).toHaveBeenCalledWith("black");
		expect(radio("Red")).toBeChecked();
		rerender(<Colors value="black" />);
		expect(radio("Black")).toBeChecked();
	});

	it("draws the check in two opposite tones so it shows on any color", () => {
		const { container } = render(<Colors value="white" />);
		const marks = [...container.querySelectorAll("label:nth-child(2) path")];
		expect(marks.map((mark) => mark.getAttribute("class"))).toEqual([
			"stroke-foreground",
			"stroke-background",
		]);
	});

	it("submits the selected value, blocks when required and resets", async () => {
		const onSubmit = vi.fn();
		const Harness = (props: Omit<ColorSwatchGroupProps, "children">) => (
			<form
				onSubmit={(event) => {
					event.preventDefault();
					onSubmit(new FormData(event.currentTarget).get("color"));
				}}
			>
				<Colors name="color" {...props} />
				<button type="submit">Save</button>
				<button type="reset">Reset</button>
			</form>
		);
		render(<Harness required />);
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSubmit).not.toHaveBeenCalled();
		await userEvent.click(radio("Black"));
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSubmit).toHaveBeenCalledWith("black");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(radio("Black")).not.toBeChecked();
	});

	it("disables the whole group or one item", async () => {
		const { rerender } = render(<Colors disabled />);
		for (const item of screen.getAllByRole("radio")) expect(item).toBeDisabled();
		rerender(
			<ColorSwatchGroup aria-label="Color">
				<ColorSwatchItem value="red" color="rgb(255, 0, 0)" label="Red" disabled />
				<ColorSwatchItem value="black" color="rgb(0, 0, 0)" label="Black" />
			</ColorSwatchGroup>,
		);
		expect(radio("Red")).toBeDisabled();
		expect(radio("Black")).toBeEnabled();
	});

	it("keeps two unnamed groups independent", async () => {
		render(
			<>
				<Colors aria-label="First" defaultValue="red" />
				<Colors aria-label="Second" defaultValue="black" />
			</>,
		);
		await userEvent.click(screen.getAllByRole("radio", { name: "White" })[0]);
		expect(screen.getAllByRole("radio", { name: "Black" })[1]).toBeChecked();
	});

	it("forwards refs and className, and rejects an item outside a group", () => {
		const group = React.createRef<HTMLDivElement>();
		const item = React.createRef<HTMLInputElement>();
		render(
			<ColorSwatchGroup ref={group} aria-label="Color" className="custom">
				<ColorSwatchItem ref={item} value="red" color="rgb(255, 0, 0)" label="Red" />
			</ColorSwatchGroup>,
		);
		expect(group.current).toHaveClass("custom");
		expect(item.current).toBe(radio("Red"));
		const silence = vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() =>
			render(<ColorSwatchItem value="red" color="rgb(255, 0, 0)" label="Red" />),
		).toThrow(/ColorSwatchGroup/);
		silence.mockRestore();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Colors name="c" defaultValue="red" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "Black" }));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["c", "black"]]);
	});
});

describe("right to left", () => {
	it("moves to the next item with the left arrow and back with the right", async () => {
		render(
			<div dir="rtl" style={{ direction: "rtl" }}>
				<Colors defaultValue="red" />
			</div>,
		);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "White" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "White" })).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Red" })).toBeChecked();
	});
});

describe("form data", () => {
	it("stays out of the form without a name, and still selects one at a time", async () => {
		render(
			<form aria-label="f">
				<Colors defaultValue="red" />
			</form>,
		);
		await userEvent.click(radio("Black"));
		expect(radio("Red")).not.toBeChecked();
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([]);
	});

	it("shows the controlled value after a reset the owner ignores", async () => {
		const onChange = vi.fn();
		/**
		 * A consumer that does nothing on reset.
		 * @returns The controlled group
		 */
		function Owned() {
			const [value, setValue] = React.useState("red");
			return (
				<Colors
					name="c"
					value={value}
					onValueChange={(next) => {
						setValue(next);
						onChange(next);
					}}
				/>
			);
		}
		render(
			<form aria-label="f">
				<Owned />
			</form>,
		);
		await userEvent.click(radio("Black"));
		onChange.mockClear();
		const form = screen.getByRole<HTMLFormElement>("form");
		act(() => form.reset());
		expect(radio("Black")).toBeChecked();
		expect([...new FormData(form).entries()]).toEqual([["c", "black"]]);
		expect(onChange).not.toHaveBeenCalled();
	});
});
