// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "../primitives/checkbox/checkbox.js";
import { RadioGroup, RadioGroupItem } from "../primitives/radio-group/radio-group.js";
import { Select, SelectTrigger, SelectValue } from "../primitives/select/select.js";
import { Slider } from "../primitives/slider/slider.js";
import { Switch } from "../primitives/switch/switch.js";
import { useResetAwareState } from "./use-reset-aware-state.js";

/**
 * A form with every control, changed from its default.
 * @param onReset - The form's own reset handler
 * @returns The form
 */
async function changedForm(
	onReset?: React.FormEventHandler<HTMLFormElement>,
): Promise<HTMLFormElement> {
	render(
		<form data-testid="form" onReset={onReset}>
			<Checkbox aria-label="cb" name="cb" />
			<Switch aria-label="sw" name="sw" />
			<RadioGroup aria-label="rg" name="rg" defaultValue="a">
				<RadioGroupItem value="a" aria-label="a" />
				<RadioGroupItem value="b" aria-label="b" />
			</RadioGroup>
			<Slider aria-label="sl" name="sl" defaultValue={[20]} />
		</form>,
	);
	await userEvent.click(screen.getByRole("checkbox"));
	await userEvent.click(screen.getByRole("switch"));
	await userEvent.click(screen.getByRole("radio", { name: "b" }));
	act(() => screen.getByRole("slider").focus());
	await userEvent.keyboard("{ArrowRight}");
	return screen.getByTestId<HTMLFormElement>("form");
}

/**
 * What the controls show.
 * @returns One value per control
 */
function shown() {
	return [
		screen.getByRole("checkbox").getAttribute("aria-checked"),
		screen.getByRole("switch").getAttribute("aria-checked"),
		screen.getByRole("radio", { name: "b" }).getAttribute("aria-checked"),
		screen.getByRole("slider").getAttribute("aria-valuenow"),
	];
}

describe("form reset on the Radix controls", () => {
	it("keeps every value when a handler cancels it", async () => {
		const form = await changedForm((event) => event.preventDefault());
		act(() => form.reset());
		expect(shown()).toEqual(["true", "true", "true", "21"]);
	});

	it("goes back to the defaults otherwise", async () => {
		const form = await changedForm();
		act(() => form.reset());
		expect(shown()).toEqual(["false", "false", "false", "20"]);
	});

	it("goes back to the defaults when a handler stops the event", async () => {
		const form = await changedForm((event) => event.stopPropagation());
		act(() => form.reset());
		await waitFor(() => expect(shown()).toEqual(["false", "false", "false", "20"]));
	});

	it("keeps every value when a handler stops and cancels the event", async () => {
		const form = await changedForm((event) => {
			event.stopPropagation();
			event.preventDefault();
		});
		act(() => form.reset());
		await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
		expect(shown()).toEqual(["true", "true", "true", "21"]);
	});

	it("reports the reset once", async () => {
		const onCheckedChange = vi.fn();
		render(
			<form data-testid="form">
				<Checkbox aria-label="cb" onCheckedChange={onCheckedChange} />
			</form>,
		);
		await userEvent.click(screen.getByRole("checkbox"));
		onCheckedChange.mockClear();
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
		expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false);
	});
});

describe("a parent that clears its value to undefined", () => {
	/**
	 * A parent that owns the value and can clear it.
	 * @returns The controls, showing the value in use
	 */
	function Clearable() {
		const [value, setValue] = React.useState<string | undefined>("a");
		const [shownValue, pick] = useResetAwareState(value, "", setValue);
		return (
			<>
				<output>{shownValue}</output>
				<button type="button" onClick={() => pick("b")}>
					Pick
				</button>
				<button type="button" onClick={() => setValue(undefined)}>
					Clear
				</button>
				<RadioGroup aria-label="rg" value={value} onValueChange={setValue}>
					<RadioGroupItem value="a" aria-label="a" />
					<RadioGroupItem value="b" aria-label="b" />
				</RadioGroup>
				<Select value={value} onValueChange={setValue}>
					<SelectTrigger aria-label="sel">
						<SelectValue placeholder="Choose" />
					</SelectTrigger>
				</Select>
			</>
		);
	}

	it("does not fall back to the last pick", async () => {
		render(<Clearable />);
		await userEvent.click(screen.getByRole("button", { name: "Pick" }));
		expect(screen.getByRole("status")).toHaveTextContent("b");
		await userEvent.click(screen.getByRole("radio", { name: "a" }));
		await userEvent.click(screen.getByRole("radio", { name: "b" }));
		await userEvent.click(screen.getByRole("button", { name: "Clear" }));
		expect(screen.getByRole("status")).toHaveTextContent(/^$/);
		expect(screen.getByRole("radio", { name: "b" })).not.toBeChecked();
		expect(screen.getByRole("combobox")).toHaveTextContent("Choose");
	});
});
