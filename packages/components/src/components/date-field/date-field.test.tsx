import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateField, type DateFieldProps } from "./date-field.js";

const CHRISTMAS_EVE = new Date(2026, 11, 24);
const segment = (name: string) => screen.getByRole("spinbutton", { name });
const texts = () =>
	screen.getAllByRole<HTMLInputElement>("spinbutton").map((input) => input.value);

const FormHarness = ({
	onSubmit,
	...props
}: DateFieldProps & { onSubmit: (data: string) => void }) => {
	return (
		<form
			aria-label="form"
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(String(new FormData(event.currentTarget).get("when")));
			}}
		>
			<DateField aria-label="When" name="when" {...props} />
			<button type="submit">Save</button>
			<button type="reset">Reset</button>
		</form>
	);
};

afterEach(() => {
	vi.useRealTimers();
});

describe("DateField", () => {
	it("names the group and exposes each segment as a spinbutton with its range", () => {
		render(<DateField aria-label="Start date" defaultValue={CHRISTMAS_EVE} />);
		expect(screen.getByRole("group", { name: "Start date" })).toBeInTheDocument();
		expect(segment("month")).toHaveAttribute("aria-valuenow", "12");
		expect(segment("month")).toHaveAttribute("aria-valuetext", "12, December");
		expect(segment("day")).toHaveAttribute("aria-valuemax", "31");
		expect(segment("year")).toHaveValue("2026");
	});

	it.each([
		["en-US", ["12", "24", "2026"]],
		["en-GB", ["24", "12", "2026"]],
		["ja-JP", ["2026", "12", "24"]],
		["th-TH", ["24", "12", "2026"]],
	])("orders segments for %s", (locale, expected) => {
		render(<DateField aria-label="Date" locale={locale} defaultValue={CHRISTMAS_EVE} />);
		expect(texts()).toEqual(expected);
	});

	it("types a whole date with auto-advance and reports it once", async () => {
		const onValueChange = vi.fn();
		render(<DateField aria-label="Date" onValueChange={onValueChange} />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("12242026");
		expect(texts()).toEqual(["12", "24", "2026"]);
		expect(onValueChange.mock.calls).toEqual([[CHRISTMAS_EVE]]);
	});

	it("advances early when no second digit can follow, and pads the result", async () => {
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("3");
		expect(segment("month")).toHaveValue("03");
		expect(segment("day")).toHaveFocus();
	});

	it("commits a pending digit on blur and moves on with a separator key", async () => {
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("1/");
		expect(segment("month")).toHaveValue("01");
		expect(segment("day")).toHaveFocus();
		await userEvent.keyboard("2");
		await userEvent.tab();
		expect(segment("day")).toHaveValue("02");
	});

	it("starts over when the next digit cannot belong to the number", async () => {
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("13");
		expect(segment("month")).toHaveValue("03");
	});

	it("ignores letters", async () => {
		render(<DateField aria-label="Date" defaultValue={CHRISTMAS_EVE} />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("ab7");
		expect(texts()).toEqual(["12", "07", "2026"]);
	});

	it("steps with the arrow, page, Home and End keys", async () => {
		render(<DateField aria-label="Date" defaultValue={CHRISTMAS_EVE} />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowUp}");
		expect(segment("day")).toHaveValue("25");
		await userEvent.keyboard("{ArrowDown}{ArrowDown}");
		expect(segment("day")).toHaveValue("23");
		await userEvent.keyboard("{PageUp}");
		expect(segment("day")).toHaveValue("30");
		await userEvent.keyboard("{PageDown}");
		expect(segment("day")).toHaveValue("23");
		await userEvent.keyboard("{Home}");
		expect(segment("day")).toHaveValue("01");
		await userEvent.keyboard("{End}");
		expect(segment("day")).toHaveValue("31");
		await userEvent.keyboard("{ArrowUp}");
		expect(segment("day")).toHaveValue("01");
	});

	it("fits the day when stepping into a shorter month", async () => {
		render(<DateField aria-label="Date" defaultValue={new Date(2026, 0, 31)} />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("{ArrowUp}");
		expect(texts()).toEqual(["02", "28", "2026"]);
	});

	it("steps an empty segment from today", async () => {
		vi.useFakeTimers({ now: CHRISTMAS_EVE, toFake: ["Date"] });
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("year"));
		await userEvent.keyboard("{ArrowUp}");
		expect(segment("year")).toHaveValue("2026");
	});

	it("moves between segments with Left, Right and Backspace on an empty one", async () => {
		render(<DateField aria-label="Date" defaultValue={CHRISTMAS_EVE} />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("{ArrowRight}");
		expect(segment("day")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(segment("month")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}{Backspace}");
		expect(segment("day")).toHaveValue("");
		await userEvent.keyboard("{Backspace}");
		expect(segment("month")).toHaveFocus();
	});

	it("reports null when a segment is cleared but keeps the other segments", async () => {
		const onValueChange = vi.fn();
		const Controlled = () => {
			const [value, setValue] = React.useState<Date | null>(CHRISTMAS_EVE);
			return (
				<DateField
					aria-label="Date"
					value={value}
					onValueChange={(next) => {
						onValueChange(next);
						setValue(next);
					}}
				/>
			);
		};
		render(<Controlled />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{Delete}");
		expect(onValueChange.mock.calls).toEqual([[null]]);
		expect(texts()).toEqual(["12", "", "2026"]);
		await userEvent.keyboard("05");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 5));
	});

	it("follows a controlled value and does not drift when the parent refuses", async () => {
		const { rerender } = render(<DateField aria-label="Date" value={CHRISTMAS_EVE} />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowUp}");
		expect(segment("day")).toHaveValue("24");
		rerender(<DateField aria-label="Date" value={new Date(2027, 0, 2)} />);
		expect(texts()).toEqual(["01", "02", "2027"]);
		rerender(<DateField aria-label="Date" value={null} />);
		expect(texts()).toEqual(["", "", ""]);
	});

	it("marks a typed date outside the range invalid and never reports it", async () => {
		const onValueChange = vi.fn();
		render(
			<DateField
				aria-label="Date"
				min={new Date(2026, 11, 10)}
				max={new Date(2026, 11, 26, 9)}
				defaultValue={CHRISTMAS_EVE}
				onValueChange={onValueChange}
			/>,
		);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("26");
		expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 26));
		expect(segment("day")).not.toHaveAttribute("aria-invalid");
		await userEvent.click(segment("day"));
		await userEvent.keyboard("27");
		expect(onValueChange).toHaveBeenLastCalledWith(null);
		expect(segment("day")).toHaveAttribute("aria-invalid", "true");
	});

	it("stops stepping at the range limit", async () => {
		render(
			<DateField aria-label="Date" max={new Date(2026, 11, 25)} defaultValue={CHRISTMAS_EVE} />,
		);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
		expect(texts()).toEqual(["12", "25", "2026"]);
	});

	it("keeps an impossible typed day visible and invalid", async () => {
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("02312026");
		expect(texts()).toEqual(["02", "31", "2026"]);
		expect(segment("day")).toHaveAttribute("aria-invalid", "true");
	});

	it("fills every segment from a pasted ISO date", () => {
		render(<DateField aria-label="Date" />);
		fireEvent.paste(segment("month"), { clipboardData: { getData: () => "2026-12-24" } });
		expect(texts()).toEqual(["12", "24", "2026"]);
	});

	it("submits YYYY-MM-DD and returns to the default on reset", async () => {
		const onSubmit = vi.fn();
		render(<FormHarness onSubmit={onSubmit} defaultValue={CHRISTMAS_EVE} />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("05");
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSubmit).toHaveBeenLastCalledWith("2026-12-05");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(texts()).toEqual(["12", "24", "2026"]);
	});

	it("blocks submission while required and empty, or half filled", async () => {
		const onSubmit = vi.fn();
		const { rerender } = render(<FormHarness onSubmit={onSubmit} required />);
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSubmit).not.toHaveBeenCalled();
		expect(segment("day")).toHaveAttribute("aria-required", "true");

		rerender(<FormHarness onSubmit={onSubmit} />);
		await userEvent.click(segment("month"));
		await userEvent.keyboard("12");
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("is not editable when disabled or read-only", async () => {
		const { rerender } = render(
			<DateField aria-label="Date" defaultValue={CHRISTMAS_EVE} disabled />,
		);
		expect(segment("day")).toBeDisabled();
		rerender(<DateField aria-label="Date" defaultValue={CHRISTMAS_EVE} readOnly />);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowUp}5{Backspace}");
		expect(texts()).toEqual(["12", "24", "2026"]);
	});

	it("focuses the first segment from a label and forwards ref and className", async () => {
		const ref = React.createRef<HTMLDivElement>();
		render(
			<>
				<label htmlFor="due">Due</label>
				<DateField ref={ref} id="due" aria-label="Due" className="custom" />
			</>,
		);
		await userEvent.click(screen.getByText("Due"));
		expect(segment("month")).toHaveFocus();
		expect(ref.current).toBe(screen.getByRole("group", { name: "Due" }));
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
				<DateField aria-label="Date" name="d" value={CHRISTMAS_EVE} onValueChange={onValueChange} />
			</form>,
		);
		expect(resetForm()).toEqual([["d", "2026-12-24"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("returns to the default without reporting it, unless the reset is cancelled", async () => {
		const onValueChange = vi.fn();
		const cancel = vi.fn((event: React.FormEvent) => event.preventDefault());
		const field = (
			<DateField aria-label="Date" name="d" defaultValue={CHRISTMAS_EVE} onValueChange={onValueChange} />
		);
		const { rerender } = render(
			<form aria-label="f" onReset={cancel}>
				{field}
			</form>,
		);
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowDown}");
		onValueChange.mockClear();
		expect(resetForm()).toEqual([["d", "2026-12-23"]]);
		expect(cancel).toHaveBeenCalledOnce();
		rerender(<form aria-label="f">{field}</form>);
		expect(resetForm()).toEqual([["d", "2026-12-24"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});
});

describe("reading direction", () => {
	it("swaps Left and Right between segments in right-to-left text", async () => {
		render(<DateField aria-label="Date" />);
		segment("day").style.direction = "rtl";
		segment("month").style.direction = "rtl";
		await userEvent.click(segment("day"));
		await userEvent.keyboard("{ArrowRight}");
		expect(segment("month")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(segment("day")).toHaveFocus();
	});
});

describe("typing over a filled segment", () => {
	it.each([[0], [1], [2]])("replaces the number with the caret at %i", async (caret) => {
		render(<DateField aria-label="Date" locale="en-GB" defaultValue={CHRISTMAS_EVE} />);
		await userEvent.click(segment("day"));
		const input = segment("day");
		if (!(input instanceof HTMLInputElement)) throw new Error("no input");
		// WebKit leaves a caret instead of the selection made on focus.
		input.setSelectionRange(caret, caret);
		await userEvent.keyboard("28022027");
		expect(texts()).toEqual(["28", "02", "2027"]);
	});

	it("keeps the segment selected when it is clicked again, and starts over", async () => {
		render(<DateField aria-label="Date" locale="en-GB" defaultValue={CHRISTMAS_EVE} />);
		const input = segment("day");
		if (!(input instanceof HTMLInputElement)) throw new Error("no input");
		await userEvent.click(input);
		await userEvent.click(input);
		expect([input.selectionStart, input.selectionEnd]).toEqual([0, 2]);
		await userEvent.keyboard("1");
		await userEvent.click(input);
		await userEvent.keyboard("05");
		expect(texts()).toEqual(["05", "12", "2026"]);
	});

	it("reads touch keyboard input from the inserted text, not from the caret", () => {
		render(<DateField aria-label="Date" locale="en-GB" defaultValue={CHRISTMAS_EVE} />);
		const insert = (data: string, value: string) =>
			fireEvent.input(segment("day"), { target: { value }, inputType: "insertText", data });
		insert("0", "024");
		expect(segment("day")).toHaveValue("0");
		insert("8", "80");
		expect(texts()).toEqual(["08", "12", "2026"]);
	});
});

describe("two-digit years", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it.each([
		["24", {}, "2024"],
		["46", {}, "2046"],
		["47", {}, "1947"],
		["30", { max: new Date(2026, 11, 31) }, "1930"],
		["60", { min: new Date(2026, 0, 1) }, "2060"],
	])("completes %s on leaving the field", async (typed, limits, expected) => {
		vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 5, 1) });
		render(<DateField aria-label="Date" {...limits} />);
		await userEvent.click(segment("year"));
		await userEvent.keyboard(typed);
		expect(segment("year")).toHaveValue(typed);
		await userEvent.tab();
		expect(segment("year")).toHaveValue(expected);
	});

	it("does not guess from one or three digits", async () => {
		render(<DateField aria-label="Date" />);
		await userEvent.click(segment("year"));
		await userEvent.keyboard("202");
		await userEvent.tab();
		expect(segment("year")).toHaveValue("");
	});
});

describe("DateField paste and direction", () => {
	const values = () => screen.getAllByRole("spinbutton").map((input) => input.getAttribute("aria-valuenow"));
	// Pastes into the first segment. False when the browser's own paste is stopped.
	const paste = (text: string) => {
		const [first] = screen.getAllByRole("spinbutton");
		return first ? fireEvent.paste(first, { clipboardData: { getData: () => text } }) : true;
	};

	it.each([
		["en-US", "12/24/2026", ["12", "24", "2026"]],
		["en-US", " 2026/12/24 ", ["12", "24", "2026"]],
		["en-GB", "24/12/2026", ["24", "12", "2026"]],
		["de-DE", "24.12.2026", ["24", "12", "2026"]],
		["ko-KR", "2026. 12. 24.", ["2026", "12", "24"]],
		["en-US", "2026-12-24T10:30", ["12", "24", "2026"]],
	])("reads a date pasted in the %s field: %s", (locale, text, expected) => {
		render(<DateField aria-label="Date" locale={locale} />);
		expect(paste(text)).toBe(false);
		expect(values()).toEqual(expected);
	});

	it.each(["24/12/2026", "2/31/2026", "12/24/26", "12242026", "\u0662\u0664/\u0661\u0662/\u0662\u0660\u0662\u0666"])(
		"changes nothing for a date it cannot read: %s",
		(text) => {
			render(<DateField aria-label="Date" />);
			expect(paste(text)).toBe(false);
			expect(values()).toEqual([null, null, null]);
		},
	);

	it("leaves a single pasted number to the segment", () => {
		render(<DateField aria-label="Date" />);
		expect(paste("12")).toBe(true);
	});

	it.each([
		["he-IL", "ltr"],
		["en-US", "ltr"],
		["ar-EG", null],
	])("keeps the written order of %s dates in right-to-left pages", (locale, dir) => {
		const { container } = render(<DateField aria-label="Date" locale={locale} />);
		expect(container.querySelector("[data-segment-group]")?.getAttribute("dir")).toBe(dir);
	});
});
