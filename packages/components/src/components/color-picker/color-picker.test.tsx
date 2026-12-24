import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { ColorPicker } from "./color-picker.js";

/**
 * A picker with a parent that keeps the color.
 * @returns The picker
 */
function Picker({ onChange }: { onChange?: (value: string) => void }) {
	const [color, setColor] = React.useState("0 100% 50%");
	return (
		<ColorPicker
			value={color}
			onChange={(next) => {
				setColor(next);
				onChange?.(next);
			}}
			aria-label="Brand color"
		/>
	);
}

/**
 * Open the popup.
 * @returns The trigger and the popup
 */
async function openPicker() {
	const trigger = screen.getByRole("button");
	await userEvent.click(trigger);
	return { trigger, dialog: await screen.findByRole("dialog") };
}

describe("ColorPicker", () => {
	it("names the trigger with its label and the color it shows", () => {
		render(<Picker />);
		const trigger = screen.getByRole("button", { name: "Brand color, #FF0000" });
		expect(trigger).toHaveTextContent("#ff0000");
	});

	it("opens a named popup with three sliders and a hex field", async () => {
		render(<Picker />);
		const { dialog } = await openPicker();
		expect(dialog).toHaveAccessibleName("Brand color");
		expect(within(dialog).getByRole("slider", { name: "Hue" })).toHaveAttribute(
			"aria-valuenow",
			"0",
		);
		expect(within(dialog).getByRole("slider", { name: "Saturation" })).toBeInTheDocument();
		expect(within(dialog).getByRole("slider", { name: "Lightness" })).toBeInTheDocument();
		expect(within(dialog).getByRole("textbox", { name: "Hex" })).toHaveValue("#ff0000");
	});

	it("has no label element that points at nothing", async () => {
		render(<Picker />);
		const { dialog } = await openPicker();
		for (const label of dialog.querySelectorAll("label")) {
			expect(label.htmlFor).not.toBe("");
		}
	});

	it("opens and closes with the keyboard", async () => {
		render(<Picker />);
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(await screen.findByRole("dialog")).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(screen.getByRole("button")).toHaveFocus();
	});

	it("changes the color with the arrow keys on a slider", async () => {
		const onChange = vi.fn();
		render(<Picker onChange={onChange} />);
		const { dialog } = await openPicker();
		within(dialog).getByRole("slider", { name: "Hue" }).focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(onChange).toHaveBeenLastCalledWith("1 100% 50%");
	});

	it("takes a valid hex value and ignores an invalid one", async () => {
		const onChange = vi.fn();
		render(<Picker onChange={onChange} />);
		const { trigger, dialog } = await openPicker();
		const field = within(dialog).getByRole("textbox", { name: "Hex" });
		await userEvent.clear(field);
		await userEvent.type(field, "nonsense");
		expect(onChange).not.toHaveBeenCalled();
		await userEvent.clear(field);
		await userEvent.type(field, "#00ff00");
		expect(onChange).toHaveBeenLastCalledWith("120 100% 50%");
		expect(trigger).toHaveTextContent("#00ff00");
	});

	it("puts the real color back when the hex field is left", async () => {
		render(<Picker />);
		const { dialog } = await openPicker();
		const field = within(dialog).getByRole("textbox", { name: "Hex" });
		await userEvent.clear(field);
		await userEvent.type(field, "nonsense");
		await userEvent.tab({ shift: true });
		expect(field).not.toHaveFocus();
		expect(field).toHaveValue("#ff0000");
	});

	it("puts the real color back when the popup reopens", async () => {
		render(<Picker />);
		const { dialog } = await openPicker();
		const field = within(dialog).getByRole("textbox", { name: "Hex" });
		await userEvent.clear(field);
		await userEvent.type(field, "nonsense{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		const reopened = await openPicker();
		expect(within(reopened.dialog).getByRole("textbox", { name: "Hex" })).toHaveValue("#ff0000");
	});

	it("keeps the color samples visible in forced colors", async () => {
		render(<Picker />);
		const { trigger, dialog } = await openPicker();
		for (const root of [trigger, dialog]) {
			expect(root.querySelector('span[style*="background-color"]')).toHaveClass(
				"[forced-color-adjust:none]",
			);
		}
	});

	it("does not open when disabled", async () => {
		render(<ColorPicker value="0 100% 50%" onChange={() => {}} disabled />);
		const trigger = screen.getByRole("button", { name: "Pick color, #FF0000" });
		expect(trigger).toBeDisabled();
		await userEvent.click(trigger);
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
