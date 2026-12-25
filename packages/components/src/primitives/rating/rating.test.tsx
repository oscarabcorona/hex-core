// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Rating } from "./rating.js";

/**
 * Fill of every symbol, from left to right.
 * @returns The fills as strings
 */
function fills(container: HTMLElement): string[] {
	return [...container.querySelectorAll("[data-fill]")].map((node) => node.getAttribute("data-fill") ?? "");
}

describe("Rating", () => {
	it("is a radio group with one named radio per star", () => {
		render(<Rating aria-label="Quality" defaultValue={3} />);
		expect(screen.getByRole("radiogroup", { name: "Quality" })).toBeInTheDocument();
		expect(screen.getAllByRole("radio")).toHaveLength(5);
		expect(screen.getByRole("radio", { name: "3 out of 5" })).toBeChecked();
	});

	it("sets a rating on click and fills up to it", async () => {
		const onValueChange = vi.fn();
		const { container } = render(<Rating aria-label="q" onValueChange={onValueChange} />);
		expect(fills(container)).toEqual(["0", "0", "0", "0", "0"]);
		await userEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
		await userEvent.unhover(screen.getByRole("radiogroup"));
		expect(fills(container)).toEqual(["1", "1", "1", "1", "0"]);
	});

	it("offers half steps", async () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<Rating aria-label="q" allowHalf defaultValue={2.5} onValueChange={onValueChange} />,
		);
		expect(screen.getAllByRole("radio")).toHaveLength(10);
		expect(screen.getByRole("radio", { name: "2.5 out of 5" })).toBeChecked();
		expect(fills(container)).toEqual(["1", "1", "0.5", "0", "0"]);
		await userEvent.click(screen.getByRole("radio", { name: "0.5 out of 5" }));
		expect(onValueChange).toHaveBeenCalledWith(0.5);
	});

	it("moves with the arrow keys", async () => {
		render(<Rating aria-label="q" defaultValue={2} />);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "3 out of 5" })).toBeChecked();
		await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "1 out of 5" })).toBeChecked();
	});

	it("clears by picking the current rating again, or with Delete", async () => {
		const onValueChange = vi.fn();
		render(<Rating aria-label="q" clearable defaultValue={3} onValueChange={onValueChange} />);
		const third = screen.getByRole("radio", { name: "3 out of 5" });
		await userEvent.click(third);
		expect(onValueChange).toHaveBeenLastCalledWith(0);
		expect(third).not.toBeChecked();
		await userEvent.click(third);
		expect(onValueChange).toHaveBeenLastCalledWith(3);
		expect(third).toBeChecked();
		await userEvent.keyboard("{Delete}");
		expect(onValueChange).toHaveBeenLastCalledWith(0);
		expect(third).not.toBeChecked();
		expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription(/Press Delete/);
	});

	it("does not clear unless clearable", async () => {
		const onValueChange = vi.fn();
		render(<Rating aria-label="q" defaultValue={3} onValueChange={onValueChange} />);
		await userEvent.click(screen.getByRole("radio", { name: "3 out of 5" }));
		await userEvent.keyboard("{Delete}");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("is an image announced as '4.5 out of 5' when read-only", () => {
		const { container } = render(<Rating readOnly value={4.5} />);
		expect(screen.getByRole("img", { name: "4.5 out of 5" })).toBeInTheDocument();
		expect(screen.queryByRole("radio")).not.toBeInTheDocument();
		expect(fills(container)).toEqual(["1", "1", "1", "1", "0.5"]);
	});

	it("previews the hovered rating and drops the preview on leave", () => {
		const { container } = render(<Rating aria-label="q" defaultValue={1} />);
		const label = screen.getByRole("radio", { name: "4 out of 5" }).closest("label");
		if (!label) throw new Error("no label");
		fireEvent.pointerEnter(label, { pointerType: "mouse" });
		expect(fills(container)).toEqual(["1", "1", "1", "1", "0"]);
		fireEvent.pointerLeave(screen.getByRole("radiogroup"));
		expect(fills(container)).toEqual(["1", "0", "0", "0", "0"]);
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<Rating aria-label="q" value={2} />);
		await userEvent.click(screen.getByRole("radio", { name: "5 out of 5" }));
		expect(screen.getByRole("radio", { name: "2 out of 5" })).toBeChecked();
		rerender(<Rating aria-label="q" value={5} />);
		expect(screen.getByRole("radio", { name: "5 out of 5" })).toBeChecked();
	});

	it("is inert when disabled", async () => {
		const onValueChange = vi.fn();
		render(<Rating aria-label="q" disabled onValueChange={onValueChange} />);
		const first = screen.getByRole("radio", { name: "1 out of 5" });
		expect(first).toBeDisabled();
		await userEvent.click(first);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("submits under its name and resets with the form", async () => {
		render(
			<form aria-label="f">
				<Rating aria-label="a" name="stars" defaultValue={4} required />
				<Rating aria-label="b" max={3} defaultValue={1} />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect([...new FormData(form).entries()]).toEqual([["stars", "4"]]);
		expect(screen.getByRole("radiogroup", { name: "a" })).toBeRequired();
		await userEvent.click(screen.getByRole("radio", { name: "2 out of 5" }));
		fireEvent.reset(form);
		expect(screen.getByRole("radio", { name: "4 out of 5" })).toBeChecked();
	});

	it("accepts a custom icon, value text, ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<Rating
				ref={ref}
				aria-label="q"
				max={3}
				className="custom"
				icon={<svg data-testid="heart" />}
				formatValue={(value, max) => `${value} de ${max}`}
			/>,
		);
		expect(screen.getAllByTestId("heart")).toHaveLength(6);
		expect(screen.getByRole("radio", { name: "2 de 3" })).toBeInTheDocument();
		expect(ref.current).toBe(screen.getByRole("radiogroup"));
		expect(ref.current).toHaveClass("custom");
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: number; onChange: (value: number) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: number) => {
			setValue(next);
			onChange(next);
		};
		return <Rating aria-label="q" name="stars" value={value} onValueChange={handleChange} />;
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
				<Rating aria-label="q" name="stars" defaultValue={4} onValueChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "2 out of 5" }));
		expect(onChange).toHaveBeenCalledWith(2);
		onChange.mockClear();
		expect(resetForm()).toEqual([["stars", "4"]]);
		expect(screen.getByRole("radio", { name: "4 out of 5" })).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={4} onChange={onChange} />
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "2 out of 5" }));
		onChange.mockClear();
		expect(resetForm()).toEqual([["stars", "2"]]);
		expect(screen.getByRole("radio", { name: "2 out of 5" })).toBeChecked();
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Rating aria-label="Score" name="r" defaultValue={1} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["r", "4"]]);
	});
});

describe("right to left", () => {
	it("moves to the next item with the left arrow and back with the right", async () => {
		render(
			<div dir="rtl" style={{ direction: "rtl" }}>
				<Rating aria-label="Score" defaultValue={2} />
			</div>,
		);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowLeft}");
		expect(screen.getByRole("radio", { name: "3 out of 5" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "3 out of 5" })).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "2 out of 5" })).toBeChecked();
	});
});

it("outlines the focused symbol in forced colors, where the ring disappears", () => {
	render(<Rating aria-label="Your rating" defaultValue={3} />);
	expect(screen.getByRole("radio", { checked: true }).closest("[data-slot=symbol]")).toHaveClass(
		"forced-colors:has-[:focus-visible]:[outline:2px_solid_CanvasText]",
	);
});
