import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MonthPicker } from "./month-picker.js";

const MAY = new Date(2026, 4, 17);
const cell = (name: string) => screen.getByRole("button", { name });

describe("MonthPicker", () => {
	it("renders a named grid of months with the selected one marked", () => {
		render(<MonthPicker aria-label="Billing month" defaultValue={MAY} />);
		expect(screen.getByRole("group", { name: "Billing month" })).toBeInTheDocument();
		expect(screen.getByRole("grid", { name: "2026" })).toBeInTheDocument();
		expect(screen.getAllByRole("row")).toHaveLength(4);
		expect(screen.getAllByRole("gridcell")).toHaveLength(12);
		expect(screen.getByRole("gridcell", { selected: true })).toContainElement(cell("May 2026"));
	});

	it("reports the first day of the chosen month", async () => {
		const onValueChange = vi.fn();
		render(<MonthPicker defaultValue={MAY} onValueChange={onValueChange} />);
		await userEvent.click(cell("Aug 2026"));
		expect(onValueChange).toHaveBeenCalledWith(new Date(2026, 7, 1));
		expect(screen.getByRole("gridcell", { selected: true })).toContainElement(cell("Aug 2026"));
	});

	it("has one tab stop and moves it with the arrow keys, across years too", async () => {
		render(<MonthPicker defaultValue={MAY} />);
		await userEvent.tab();
		await userEvent.tab();
		await userEvent.tab();
		expect(cell("May 2026")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(cell("Jun 2026")).toHaveFocus();
		await userEvent.keyboard("{ArrowDown}");
		expect(cell("Sep 2026")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}{ArrowLeft}");
		expect(cell("May 2026")).toHaveFocus();
		await userEvent.keyboard("{ArrowUp}{ArrowUp}");
		expect(cell("Nov 2025")).toHaveFocus();
		await userEvent.tab();
		expect(document.body).toHaveFocus();
	});

	it("supports Home, End, Ctrl+Home, Ctrl+End, Page Up, Page Down and Enter", async () => {
		const onValueChange = vi.fn();
		render(<MonthPicker defaultValue={MAY} onValueChange={onValueChange} />);
		cell("May 2026").focus();
		await userEvent.keyboard("{Home}");
		expect(cell("Apr 2026")).toHaveFocus();
		await userEvent.keyboard("{End}");
		expect(cell("Jun 2026")).toHaveFocus();
		await userEvent.keyboard("{Control>}{Home}{/Control}");
		expect(cell("Jan 2026")).toHaveFocus();
		await userEvent.keyboard("{Control>}{End}{/Control}");
		expect(cell("Dec 2026")).toHaveFocus();
		await userEvent.keyboard("{PageDown}");
		expect(cell("Dec 2027")).toHaveFocus();
		await userEvent.keyboard("{PageUp}{Enter}");
		expect(onValueChange).toHaveBeenCalledWith(new Date(2026, 11, 1));
	});

	it("changes year with the buttons without stealing focus", async () => {
		render(<MonthPicker defaultValue={MAY} />);
		await userEvent.click(cell("Next year"));
		expect(screen.getByRole("grid", { name: "2027" })).toBeInTheDocument();
		expect(cell("Next year")).toHaveFocus();
		await userEvent.click(cell("Previous year"));
		expect(screen.getByRole("grid", { name: "2026" })).toBeInTheDocument();
	});

	it("limits cells, pages and keyboard movement to min and max", async () => {
		render(
			<MonthPicker defaultValue={MAY} min={new Date(2026, 3, 20)} max={new Date(2026, 5, 2)} />,
		);
		expect(cell("Mar 2026")).toBeDisabled();
		expect(cell("Apr 2026")).toBeEnabled();
		expect(cell("Jun 2026")).toBeEnabled();
		expect(cell("Jul 2026")).toBeDisabled();
		expect(cell("Previous year")).toHaveAttribute("aria-disabled", "true");
		expect(cell("Next year")).toHaveAttribute("aria-disabled", "true");
		cell("May 2026").focus();
		await userEvent.keyboard("{PageDown}");
		expect(cell("Jun 2026")).toHaveFocus();
	});

	it("keeps focus on a page button that reaches the limit", async () => {
		render(<MonthPicker defaultValue={MAY} max={new Date(2027, 5, 1)} />);
		cell("Next year").focus();
		await userEvent.keyboard("{Enter}");
		expect(cell("Next year")).toHaveFocus();
		expect(cell("Next year")).toBeEnabled();
		await userEvent.keyboard("{Enter}");
		expect(screen.getByRole("grid", { name: "2027" })).toBeInTheDocument();
	});

	it("picks quarters", async () => {
		const onValueChange = vi.fn();
		render(
			<MonthPicker granularity="quarter" defaultValue={MAY} onValueChange={onValueChange} />,
		);
		expect(screen.getAllByRole("gridcell")).toHaveLength(4);
		expect(screen.getByRole("gridcell", { selected: true })).toHaveTextContent("Q2");
		await userEvent.click(cell("Q4 2026"));
		expect(onValueChange).toHaveBeenCalledWith(new Date(2026, 9, 1));
	});

	it("picks years on pages of twelve", async () => {
		const onValueChange = vi.fn();
		render(<MonthPicker granularity="year" defaultValue={MAY} onValueChange={onValueChange} />);
		expect(screen.getByRole("grid", { name: "2016 – 2027" })).toBeInTheDocument();
		await userEvent.click(cell("Next years"));
		await userEvent.click(cell("2030"));
		expect(onValueChange).toHaveBeenCalledWith(new Date(2030, 0, 1));
	});

	it("stays on the controlled value and follows it to another page", async () => {
		const { rerender } = render(<MonthPicker value={MAY} />);
		await userEvent.click(cell("Aug 2026"));
		expect(screen.getByRole("gridcell", { selected: true })).toContainElement(cell("May 2026"));
		rerender(<MonthPicker value={new Date(2024, 1, 29)} />);
		expect(screen.getByRole("gridcell", { selected: true })).toContainElement(
			cell("Feb 2024"),
		);
	});

	it.each([
		["month", "2026-05"],
		["quarter", "2026-Q2"],
		["year", "2026"],
	] as const)("submits a %s as %s", (granularity, expected) => {
		const { container } = render(
			<form>
				<MonthPicker name="period" granularity={granularity} defaultValue={MAY} />
			</form>,
		);
		const form = container.querySelector("form");
		expect(new FormData(form ?? undefined).get("period")).toBe(expected);
	});

	it("disables every control, uses the locale and forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<MonthPicker ref={ref} className="custom" locale="es-ES" value={MAY} disabled />);
		for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
		expect(cell("may 2026")).toBeInTheDocument();
		expect(ref.current).toBe(screen.getByRole("group"));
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
				<MonthPicker aria-label="Date" name="d" value={MAY} onValueChange={onValueChange} />
			</form>,
		);
		expect(resetForm()).toEqual([["d", "2026-05"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("returns to the default without reporting it, unless the reset is cancelled", async () => {
		const onValueChange = vi.fn();
		const cancel = vi.fn((event: React.FormEvent) => event.preventDefault());
		const field = (
			<MonthPicker aria-label="Date" name="d" defaultValue={MAY} onValueChange={onValueChange} />
		);
		const { rerender } = render(
			<form aria-label="f" onReset={cancel}>
				{field}
			</form>,
		);
		await userEvent.click(cell("Aug 2026"));
		onValueChange.mockClear();
		expect(resetForm()).toEqual([["d", "2026-08"]]);
		expect(cancel).toHaveBeenCalledOnce();
		rerender(<form aria-label="f">{field}</form>);
		expect(resetForm()).toEqual([["d", "2026-05"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});
});

describe("first render", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("hydrates when the year changed between server and browser", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 11, 31, 23, 30));
		const picker = <MonthPicker aria-label="Month" />;
		const container = document.createElement("div");
		container.innerHTML = renderToString(picker);
		document.body.append(container);
		vi.setSystemTime(new Date(2027, 0, 1, 1, 0));
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		render(picker, { container, hydrate: true, onRecoverableError });
		expect(onError).not.toHaveBeenCalled();
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(screen.getByRole("grid", { name: "2027" })).toBeInTheDocument();
		expect(cell("Jan 2027")).toHaveAttribute("aria-current", "date");
		expect(screen.getByRole("group")).not.toHaveClass("invisible");
	});
});

describe("languages", () => {
	it("takes quarter texts from formatQuarter", async () => {
		render(
			<MonthPicker granularity="quarter" defaultValue={MAY} formatQuarter={(n) => `T${n}`} />,
		);
		expect(screen.getByRole("gridcell", { selected: true })).toHaveTextContent("T2");
		expect(cell("T4 2026")).toHaveTextContent("T4");
	});

	it("swaps Left and Right in right-to-left text", async () => {
		render(<MonthPicker defaultValue={MAY} />);
		screen.getByRole("grid").style.direction = "rtl";
		cell("May 2026").focus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(cell("Jun 2026")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}{ArrowRight}");
		expect(cell("Apr 2026")).toHaveFocus();
	});
});

describe("cell names", () => {
	it.each(["en-US", "es-ES", "de-DE", "ja-JP", "ru-RU"])("contain the visible text in %s", (locale) => {
		render(<MonthPicker defaultValue={MAY} locale={locale} />);
		for (const gridcell of screen.getAllByRole("gridcell")) {
			const name = gridcell.querySelector("button")?.getAttribute("aria-label");
			expect(name).toContain(gridcell.textContent);
			expect(name).toContain("2026");
		}
	});
});

describe("MonthPicker high contrast", () => {
	it("keeps the selected month visible", () => {
		render(<MonthPicker aria-label="Month" value={new Date(2026, 4, 1)} />);
		expect(screen.getByRole("button", { name: "May 2026" })).toHaveClass(
			"forced-colors:!bg-[Highlight]",
			"forced-colors:!text-[HighlightText]",
			"forced-colors:forced-color-adjust-none",
		);
	});
});
