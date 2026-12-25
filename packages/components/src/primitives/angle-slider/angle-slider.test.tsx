// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { AngleSlider } from "./angle-slider.js";

/**
 * Give the dial a 100 by 100 box at the origin, so its center is (50, 50).
 * @returns The dial
 */
function placeDial(): HTMLElement {
	const dial = screen.getByRole("slider");
	vi.spyOn(dial, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
	dial.setPointerCapture = vi.fn();
	return dial;
}

describe("AngleSlider", () => {
	it("is a named slider from 0 to 359 with a readable value", () => {
		render(<AngleSlider aria-label="Rotation" defaultValue={45} />);
		const dial = screen.getByRole("slider", { name: "Rotation" });
		expect(dial).toHaveAttribute("aria-valuemin", "0");
		expect(dial).toHaveAttribute("aria-valuemax", "359");
		expect(dial).toHaveAttribute("aria-valuenow", "45");
		expect(dial).toHaveAttribute("aria-valuetext", "45°");
	});

	it.each([
		["{ArrowUp}", 95],
		["{ArrowRight}", 95],
		["{ArrowDown}", 85],
		["{ArrowLeft}", 85],
		["{Shift>}{ArrowUp}{/Shift}", 120],
		["{PageUp}", 120],
		["{PageDown}", 60],
		["{Home}", 0],
		["{End}", 355],
	])("%s moves 90 to %i", async (key, expected) => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		render(
			<AngleSlider
				aria-label="r"
				defaultValue={90}
				step={5}
				largeStep={30}
				onValueChange={onValueChange}
				onValueCommit={onValueCommit}
			/>,
		);
		await userEvent.tab();
		await userEvent.keyboard(key);
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(expected);
		expect(onValueCommit).toHaveBeenCalledExactlyOnceWith(expected);
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", String(expected));
	});

	it("wraps past the top in both directions", async () => {
		render(<AngleSlider aria-label="r" defaultValue={359} />);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowUp}");
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "0");
		await userEvent.keyboard("{ArrowDown}");
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "359");
	});

	it("follows the pointer while dragging and commits once", () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		render(<AngleSlider aria-label="r" onValueChange={onValueChange} onValueCommit={onValueCommit} />);
		const dial = placeDial();
		fireEvent.pointerMove(dial, { clientX: 100, clientY: 50 });
		expect(onValueChange).not.toHaveBeenCalled();
		fireEvent.pointerDown(dial, { clientX: 100, clientY: 50, button: 0 });
		expect(dial).toHaveFocus();
		fireEvent.pointerMove(dial, { clientX: 50, clientY: 100 });
		fireEvent.pointerMove(dial, { clientX: 0, clientY: 50 });
		fireEvent.pointerUp(dial);
		fireEvent.pointerMove(dial, { clientX: 50, clientY: 0 });
		expect(onValueChange.mock.calls.flat()).toEqual([90, 180, 270]);
		expect(onValueCommit).toHaveBeenCalledExactlyOnceWith(270);
	});

	it("snaps a drag to the step", () => {
		render(<AngleSlider aria-label="r" step={45} />);
		const dial = placeDial();
		fireEvent.pointerDown(dial, { clientX: 95, clientY: 45, button: 0 });
		expect(dial).toHaveAttribute("aria-valuenow", "90");
	});

	it("follows a controlled value", async () => {
		const { rerender } = render(<AngleSlider aria-label="r" value={10} />);
		await userEvent.tab();
		await userEvent.keyboard("{ArrowUp}");
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "10");
		rerender(<AngleSlider aria-label="r" value={200} />);
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "200");
	});

	it("is inert and unfocusable when disabled", async () => {
		const onValueChange = vi.fn();
		render(<AngleSlider aria-label="r" disabled onValueChange={onValueChange} />);
		const dial = placeDial();
		await userEvent.tab();
		expect(dial).not.toHaveFocus();
		fireEvent.keyDown(dial, { key: "ArrowUp" });
		fireEvent.pointerDown(dial, { clientX: 100, clientY: 50, button: 0 });
		expect(dial).toHaveAttribute("aria-disabled", "true");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("submits the angle, and forwards ref, className and center content", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<form aria-label="f">
				<AngleSlider ref={ref} aria-label="r" name="angle" defaultValue={120} className="custom">
					SE
				</AngleSlider>
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).get("angle")).toBe("120");
		expect(screen.getByText("SE")).toBeInTheDocument();
		expect(ref.current).toBe(screen.getByRole("slider"));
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
		return <AngleSlider aria-label="r" name="angle" value={value} onValueChange={handleChange} />;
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
				<AngleSlider aria-label="r" name="angle" defaultValue={90} onValueChange={onChange} />
			</form>,
		);
		await userEvent.tab();
		await userEvent.keyboard("{Home}");
		expect(onChange).toHaveBeenCalledWith(0);
		onChange.mockClear();
		expect(resetForm()).toEqual([["angle", "90"]]);
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "90");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={90} onChange={onChange} />
			</form>,
		);
		await userEvent.tab();
		await userEvent.keyboard("{Home}");
		onChange.mockClear();
		expect(resetForm()).toEqual([["angle", "0"]]);
		expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "0");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<AngleSlider aria-label="Angle" name="a" defaultValue={10} />
				<button type="reset">Reset</button>
			</form>,
		);
		screen.getByRole("slider").focus();
		await userEvent.keyboard("{ArrowRight}");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["a", "11"]]);
	});
});

describe("fast drags", () => {
	it("commits the angle on screen when two moves land before a render", () => {
		const onValueCommit = vi.fn();
		render(<AngleSlider aria-label="Angle" defaultValue={0} onValueCommit={onValueCommit} />);
		const dial = placeDial();
		fireEvent.pointerDown(dial, { clientX: 100, clientY: 50, button: 0, pointerId: 1 });
		act(() => {
			fireEvent.pointerMove(dial, { clientX: 50, clientY: 100, pointerId: 1 });
			fireEvent.pointerMove(dial, { clientX: 100, clientY: 50, pointerId: 1 });
		});
		fireEvent.pointerUp(dial, { clientX: 100, clientY: 50, pointerId: 1 });
		expect(dial).toHaveAttribute("aria-valuenow", "90");
		expect(onValueCommit).toHaveBeenCalledExactlyOnceWith(90);
	});
});

describe("AngleSlider steps that do not divide 360", () => {
	it("wraps between 0 and the last step, one step at a time", async () => {
		render(<AngleSlider aria-label="Rotation" step={7} defaultValue={357} />);
		const dial = screen.getByRole("slider");
		act(() => dial.focus());
		await userEvent.keyboard("{ArrowRight}");
		expect(dial).toHaveAttribute("aria-valuenow", "0");
		await userEvent.keyboard("{ArrowLeft}");
		expect(dial).toHaveAttribute("aria-valuenow", "357");
		await userEvent.keyboard("{ArrowLeft}");
		expect(dial).toHaveAttribute("aria-valuenow", "350");
	});

	it("shows decimal steps without floating point noise", async () => {
		render(<AngleSlider aria-label="Rotation" step={0.1} defaultValue={0.2} />);
		const dial = screen.getByRole("slider");
		act(() => dial.focus());
		await userEvent.keyboard("{ArrowRight}");
		expect(dial).toHaveAttribute("aria-valuetext", "0.3°");
	});

	it("never goes above aria-valuemax with a decimal step", async () => {
		render(<AngleSlider aria-label="Rotation" step={0.1} />);
		const dial = screen.getByRole("slider");
		act(() => dial.focus());
		await userEvent.keyboard("{ArrowLeft}");
		expect(dial).toHaveAttribute("aria-valuenow", "359.9");
		expect(dial).toHaveAttribute("aria-valuemax", "359.9");
	});
});

describe("AngleSlider values off the step grid", () => {
	it("stops at 0 on the way down before it wraps", async () => {
		render(<AngleSlider aria-label="Rotation" step={15} defaultValue={10} />);
		const dial = screen.getByRole("slider");
		act(() => dial.focus());
		await userEvent.keyboard("{ArrowLeft}");
		expect(dial).toHaveAttribute("aria-valuenow", "0");
		await userEvent.keyboard("{ArrowLeft}");
		expect(dial).toHaveAttribute("aria-valuenow", "345");
	});
});
