import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompareSlider, type CompareSliderProps } from "./compare-slider.js";

/**
 * Render with a 200 by 100 box at the origin and working pointer capture.
 * @param props - Props to override
 * @returns The root and the slider
 */
function setup(props: Partial<CompareSliderProps> = {}) {
	const { container } = render(<CompareSlider before="A" after="B" {...props} />);
	const root = container.querySelector<HTMLElement>("[data-orientation]");
	if (!root) throw new Error("root not found");
	root.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
	let captured = false;
	root.setPointerCapture = () => {
		captured = true;
	};
	root.hasPointerCapture = () => captured;
	return { root, slider: screen.getByRole("slider") };
}

describe("CompareSlider", () => {
	const onValueChange = vi.fn();
	beforeEach(() => onValueChange.mockReset());

	it("has a slider with a name, range and spoken position", () => {
		const { slider } = setup({ defaultValue: 30, label: "Compare edits", beforeLabel: "Raw" });
		expect(slider).toHaveAccessibleName("Compare edits");
		expect(slider).toHaveAttribute("aria-valuemin", "0");
		expect(slider).toHaveAttribute("aria-valuemax", "100");
		expect(slider).toHaveAttribute("aria-valuenow", "30");
		expect(slider).toHaveAttribute("aria-valuetext", "30% Raw");
	});

	it.each([
		["{ArrowRight}", "52"],
		["{ArrowUp}", "52"],
		["{ArrowLeft}", "48"],
		["{ArrowDown}", "48"],
		["{PageUp}", "70"],
		["{PageDown}", "30"],
		["{Home}", "0"],
		["{End}", "100"],
	])("handles %s", async (key, expected) => {
		const { slider } = setup({ step: 2 });
		slider.focus();
		await userEvent.keyboard(key);
		expect(slider).toHaveAttribute("aria-valuenow", expected);
	});

	it("flips the horizontal arrows from right to left", async () => {
		const { root, slider } = setup({ step: 5 });
		root.style.direction = "rtl";
		slider.style.direction = "rtl";
		slider.focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(slider).toHaveAttribute("aria-valuenow", "45");
		fireEvent.pointerDown(root, { clientX: 20, button: 0, pointerId: 1 });
		expect(slider).toHaveAttribute("aria-valuenow", "90");
	});

	it("follows a drag, ignores a hover, and focuses the divider", () => {
		const { root, slider } = setup({ onValueChange });
		fireEvent.pointerMove(root, { clientX: 20, pointerId: 1 });
		expect(onValueChange).not.toHaveBeenCalled();
		fireEvent.pointerDown(root, { clientX: 50, button: 0, pointerId: 1 });
		expect(onValueChange).toHaveBeenLastCalledWith(25);
		expect(slider).toHaveFocus();
		fireEvent.pointerMove(root, { clientX: 500, pointerId: 1 });
		expect(slider).toHaveAttribute("aria-valuenow", "100");
	});

	it("measures from the bottom when vertical, so up always increases", () => {
		const { root, slider } = setup({ orientation: "vertical" });
		expect(slider).toHaveAttribute("aria-orientation", "vertical");
		fireEvent.pointerDown(root, { clientY: 20, button: 0, pointerId: 1 });
		expect(slider).toHaveAttribute("aria-valuenow", "80");
		expect(slider).toHaveAttribute("aria-valuetext", "80% After");
	});

	it("does not move by itself when controlled", async () => {
		const { slider } = setup({ value: 40, onValueChange });
		slider.focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(onValueChange).toHaveBeenCalledWith(41);
		expect(slider).toHaveAttribute("aria-valuenow", "40");
	});

	it("ignores all input when disabled", () => {
		const { root, slider } = setup({ disabled: true, onValueChange });
		expect(slider).toHaveAttribute("aria-disabled", "true");
		expect(slider).toHaveAttribute("tabindex", "-1");
		fireEvent.keyDown(slider, { key: "End" });
		fireEvent.pointerDown(root, { clientX: 10, button: 0, pointerId: 1 });
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("forwards ref and className", () => {
		const ref = createRef<HTMLDivElement>();
		const { root } = setup({ ref, className: "custom" });
		expect(ref.current).toBe(root);
		expect(root).toHaveClass("custom");
	});
});
