import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateTimePicker } from "./date-time-picker.js";

// React 18 drops a ref handed to a function component, and the popover then has
// nothing to sit next to. So the trigger's child has to be a DOM element.
const triggerChildren = vi.hoisted((): unknown[] => []);
vi.mock("../popover/popover.js", async (importOriginal) => {
	const original = await importOriginal<typeof import("../popover/popover.js")>();
	return {
		...original,
		PopoverTrigger: (props: React.ComponentProps<typeof original.PopoverTrigger>) => {
			triggerChildren.push(React.isValidElement(props.children) ? props.children.type : null);
			return <original.PopoverTrigger {...props} />;
		},
	};
});

const START = new Date(2026, 11, 24, 14, 5);
const open = async () => userEvent.click(screen.getByRole("button"));
const button = (name: string) => screen.getByRole("button", { name });
const segment = (name: string) => screen.getByRole("spinbutton", { name });

describe("DateTimePicker", () => {
	it("shows the value in the requested clock style", () => {
		const { rerender } = render(
			<DateTimePicker aria-label="Starts" value={START} hourCycle="h12" />,
		);
		expect(button("Starts, Dec 24, 2026, 2:05 PM")).toBeInTheDocument();
		rerender(<DateTimePicker aria-label="Starts" value={START} hourCycle="h23" />);
		expect(button("Starts, Dec 24, 2026, 14:05")).toBeInTheDocument();
	});

	it("keeps the time when the day changes and stays open", async () => {
		const onValueChange = vi.fn();
		render(<DateTimePicker defaultValue={START} onValueChange={onValueChange} />);
		await open();
		await userEvent.click(button("Friday, December 18, 2026"));
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 18, 14, 5));
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("edits a 12-hour time by typing and by choosing AM or PM", async () => {
		const onValueChange = vi.fn();
		render(<DateTimePicker defaultValue={START} onValueChange={onValueChange} hourCycle="h12" />);
		await open();
		expect(segment("hour")).toHaveValue("02");
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("1130");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 23, 30));
		await userEvent.selectOptions(screen.getByRole("combobox"), "AM");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 11, 30));
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("12");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 0, 30));
	});

	it("edits a 24-hour time with the keyboard and wraps", async () => {
		const onValueChange = vi.fn();
		render(
			<DateTimePicker
				defaultValue={new Date(2026, 11, 24, 23, 45)}
				onValueChange={onValueChange}
				hourCycle="h23"
				minuteStep={15}
			/>,
		);
		await open();
		expect(screen.queryByRole("combobox")).toBeNull();
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("{ArrowUp}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 0, 45));
		await userEvent.keyboard("{ArrowRight}{ArrowDown}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 0, 30));
	});

	it("restores the time when a cleared segment is left empty", async () => {
		render(<DateTimePicker defaultValue={START} hourCycle="h23" />);
		await open();
		await userEvent.click(segment("minute"));
		await userEvent.keyboard("{Backspace}");
		expect(segment("minute")).toHaveValue("");
		await userEvent.tab();
		expect(segment("minute")).toHaveValue("05");
	});

	it("reports nothing until a day exists, then uses the time already set", async () => {
		const onValueChange = vi.fn();
		render(
			<DateTimePicker
				onValueChange={onValueChange}
				hourCycle="h23"
				defaultTime="09:30"
				min={new Date(2030, 0, 1)}
				max={new Date(2030, 0, 31)}
			/>,
		);
		await open();
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("10");
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.click(button("Tuesday, January 15, 2030"));
		expect(onValueChange.mock.calls).toEqual([[new Date(2030, 0, 15, 10, 30)]]);
	});

	it("moves a choice outside the limits to the nearest allowed moment", async () => {
		const onValueChange = vi.fn();
		const min = new Date(2026, 11, 20, 9, 30);
		const max = new Date(2026, 11, 24, 15);
		render(
			<DateTimePicker
				defaultValue={new Date(2026, 11, 22, 8, 0)}
				min={min}
				max={max}
				onValueChange={onValueChange}
				hourCycle="h23"
			/>,
		);
		await open();
		expect(button("Saturday, December 19, 2026")).toBeDisabled();
		await userEvent.click(button("Sunday, December 20, 2026"));
		expect(onValueChange).toHaveBeenLastCalledWith(min);
		await userEvent.click(button("Thursday, December 24, 2026"));
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("20");
		expect(onValueChange).toHaveBeenLastCalledWith(max);
	});

	it("closes with Done and returns focus; Clear empties the value", async () => {
		const onValueChange = vi.fn();
		render(<DateTimePicker defaultValue={START} onValueChange={onValueChange} />);
		await open();
		await userEvent.click(button("Done"));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.getByRole("button")).toHaveFocus();
		await open();
		await userEvent.click(button("Clear"));
		expect(onValueChange.mock.calls).toEqual([[null]]);
		expect(screen.getByRole("button")).toHaveTextContent("Pick a date and time");
	});

	it("submits local time and blocks an empty required field", async () => {
		const onSubmit = vi.fn();
		const Harness = ({ value }: { value: Date | null }) => (
			<form
				onSubmit={(event) => {
					event.preventDefault();
					onSubmit(new FormData(event.currentTarget).get("at"));
				}}
			>
				<DateTimePicker name="at" required value={value} />
				<button type="submit">Save</button>
			</form>
		);
		const { rerender } = render(<Harness value={null} />);
		await userEvent.click(button("Save"));
		expect(onSubmit).not.toHaveBeenCalled();
		rerender(<Harness value={START} />);
		await userEvent.click(button("Save"));
		expect(onSubmit).toHaveBeenCalledWith("2026-12-24T14:05");
	});

	it("does not open when disabled and forwards ref and className", async () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(<DateTimePicker ref={ref} className="custom" disabled />);
		await open();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(ref.current).toHaveClass("custom");
	});
});

describe("form reset", () => {
	/**
	 * Reset the form around the picker.
	 * @returns What the form would submit afterwards
	 */
	function resetForm(): [string, FormDataEntryValue][] {
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		act(() => form.reset());
		return [...new FormData(form).entries()];
	}

	it("keeps a controlled value and reports nothing", () => {
		const onValueChange = vi.fn();
		render(
			<form aria-label="f">
				<DateTimePicker aria-label="Date" name="d" value={START} onValueChange={onValueChange} />
			</form>,
		);
		expect(resetForm()).toEqual([["d", "2026-12-24T14:05"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("returns to the default without reporting it, unless the reset is cancelled", async () => {
		const onValueChange = vi.fn();
		const cancel = vi.fn((event: React.FormEvent) => event.preventDefault());
		const field = (
			<DateTimePicker aria-label="Date" name="d" defaultValue={START} onValueChange={onValueChange} />
		);
		const { rerender } = render(
			<form aria-label="f" onReset={cancel}>
				{field}
			</form>,
		);
		await open();
		await userEvent.click(button("Friday, December 18, 2026"));
		await userEvent.click(button("Done"));
		onValueChange.mockClear();
		expect(resetForm()).toEqual([["d", "2026-12-18T14:05"]]);
		expect(cancel).toHaveBeenCalledOnce();
		rerender(<form aria-label="f">{field}</form>);
		expect(resetForm()).toEqual([["d", "2026-12-24T14:05"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});
});

describe("calendar navigation", () => {
	it("follows right-to-left text around the trigger", async () => {
		render(<DateTimePicker aria-label="Date" defaultValue={START} />);
		const root = screen.getByRole("button").parentElement;
		if (!root) throw new Error("no root");
		root.style.direction = "rtl";
		await open();
		expect(screen.getByRole("dialog")).toHaveAttribute("dir", "rtl");
		const start = document.activeElement?.getAttribute("aria-label");
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toHaveAccessibleName("Wednesday, December 23, 2026");
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement?.getAttribute("aria-label")).toBe(start);
	});

	it("names the month buttons, with texts that can be translated", async () => {
		const { unmount } = render(<DateTimePicker aria-label="Date" />);
		await open();
		expect(screen.getByRole("button", { name: "Previous month" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Next month" })).toBeInTheDocument();
		unmount();
		render(<DateTimePicker aria-label="Date" previousLabel="Mes anterior" nextLabel="Mes siguiente" />);
		await open();
		expect(screen.getByRole("button", { name: "Mes anterior" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Mes siguiente" })).toBeInTheDocument();
	});
});

describe("minuteStep", () => {
	it("wraps down and ends on the last whole step", async () => {
		const onValueChange = vi.fn();
		render(
			<DateTimePicker
				defaultValue={new Date(2026, 11, 24, 9, 0)}
				onValueChange={onValueChange}
				hourCycle="h23"
				minuteStep={15}
			/>,
		);
		await open();
		await userEvent.click(segment("minute"));
		await userEvent.keyboard("{ArrowDown}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 9, 45));
		await userEvent.keyboard("{Home}{End}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 9, 45));
	});
});

describe("typing over a filled segment", () => {
	it("replaces the number wherever the caret is", async () => {
		const onValueChange = vi.fn();
		render(<DateTimePicker defaultValue={START} onValueChange={onValueChange} hourCycle="h23" />);
		await open();
		await userEvent.click(segment("hour"));
		const input = segment("hour");
		if (!(input instanceof HTMLInputElement)) throw new Error("no input");
		input.setSelectionRange(0, 0);
		await userEvent.keyboard("0915");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 9, 15));
	});
});

describe("trigger text", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("does not depend on how the runtime joins a date and a time", () => {
		const Original = Intl.DateTimeFormat;
		/** WebKit writes "Dec 24, 2026 at 14:05" where Node writes a comma. */
		class WebKitFormat extends Original {
			constructor(locale?: string, options?: Intl.DateTimeFormatOptions) {
				super(locale, options);
				if (options?.dateStyle && options.timeStyle) {
					Object.defineProperty(this, "format", { value: () => "Dec 24, 2026 at 14:05" });
				}
			}
		}
		vi.stubGlobal("Intl", { ...Intl, DateTimeFormat: WebKitFormat, DisplayNames: Intl.DisplayNames });
		render(<DateTimePicker value={START} hourCycle="h23" />);
		expect(screen.getByRole("button")).toHaveTextContent("Dec 24, 2026, 14:05");
	});
});

describe("DateTimePicker popup name", () => {
	it("comes from the label tied to the trigger, not the placeholder", async () => {
		render(
			<>
				<label htmlFor="when">Time off</label>
				<DateTimePicker id="when" />
			</>,
		);
		await userEvent.click(screen.getByLabelText("Time off"));
		expect(screen.getByRole("dialog", { name: "Time off" })).toBeInTheDocument();
	});
});

describe("DateTimePicker on React 18", () => {
	it("hands the popover a DOM element as its trigger", () => {
		triggerChildren.length = 0;
		render(<DateTimePicker />);
		expect(triggerChildren.length).toBeGreaterThan(0);
		expect(new Set(triggerChildren)).toEqual(new Set(["button"]));
	});
});

describe("DateTimePicker limits on a 12-hour clock", () => {
	const nine = new Date(2026, 11, 24, 9);
	const five = new Date(2026, 11, 24, 17);

	it("takes the half of the day that the limits allow", async () => {
		const onValueChange = vi.fn();
		render(
			<DateTimePicker defaultValue={nine} min={nine} max={five} hourCycle="h12" onValueChange={onValueChange} />,
		);
		await open();
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("1{Tab}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 24, 13));
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("7{Tab}");
		expect(onValueChange).toHaveBeenLastCalledWith(five);
	});

	/**
	 * Press keys in the hour segment.
	 * @returns The time that comes out, as HH:MM
	 */
	const pressInHour = async (from: [number, number], keys: string, limits: { min?: Date; max?: Date }) => {
		const onValueChange = vi.fn<(value: Date | null) => void>();
		render(
			<DateTimePicker
				defaultValue={new Date(2026, 11, 24, ...from)}
				hourCycle="h12"
				onValueChange={onValueChange}
				{...limits}
			/>,
		);
		await open();
		await userEvent.click(segment("hour"));
		await userEvent.keyboard(keys);
		const result = onValueChange.mock.lastCall?.[0];
		expect(result?.getDate()).toBe(24);
		return result?.toTimeString().slice(0, 5);
	};

	it.each<[string, [number, number], string, { min?: Date; max?: Date }, string]>([
		["down past a lone min", [9, 30], "{ArrowDown}", { min: nine }, "09:00"],
		["a page down past a lone min", [10, 30], "{PageDown}", { min: nine }, "09:00"],
		["up past a lone max", [16, 30], "{ArrowUp}", { max: five }, "17:00"],
		["up over noon", [11, 0], "{ArrowUp}", { min: nine }, "12:00"],
		["down over noon", [12, 0], "{ArrowDown}", { max: five }, "11:00"],
	])("steps %s", async (_name, from, keys, limits, expected) => {
		expect(await pressInHour(from, keys, limits)).toBe(expected);
	});

	it("keeps a typed hour when only one limit rules out this half of the day", async () => {
		expect(await pressInHour([9, 30], "1{Tab}", { min: nine })).toBe("13:30");
	});
});

describe("DateTimePicker on clock-change days", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it.each([
		["h23", "2026-03-08T07:30:00Z", "2026-03-08T06:30:00Z"],
		["h12", "2026-03-08T07:30:00Z", "2026-03-08T06:30:00Z"],
	] as const)("steps down over the skipped hour, %s", async (hourCycle, from, to) => {
		vi.stubEnv("TZ", "America/New_York");
		const onValueChange = vi.fn();
		render(
			<DateTimePicker defaultValue={new Date(from)} hourCycle={hourCycle} onValueChange={onValueChange} />,
		);
		await open();
		await userEvent.click(segment("hour"));
		await userEvent.keyboard("{ArrowDown}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(to));
	});

	it("stays in the repeated hour when only the minutes change", async () => {
		vi.stubEnv("TZ", "America/New_York");
		const onValueChange = vi.fn();
		render(
			<DateTimePicker defaultValue={new Date("2026-11-01T06:30:00Z")} hourCycle="h23" onValueChange={onValueChange} />,
		);
		await open();
		await userEvent.click(segment("minute"));
		await userEvent.keyboard("{ArrowUp}");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date("2026-11-01T06:31:00Z"));
	});
});
