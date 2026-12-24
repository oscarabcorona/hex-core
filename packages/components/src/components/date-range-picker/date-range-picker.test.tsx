import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateRangePicker } from "./date-range-picker.js";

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

const RANGE = { from: new Date(2026, 11, 3), to: new Date(2026, 11, 9) };
const day = (name: RegExp | string) => screen.getByRole("button", { name });
const open = async () => userEvent.click(screen.getByRole("button"));

/**
 * Replace matchMedia with one whose answer a test can change.
 * @param wide - The first answer
 * @returns The active listeners and a way to change the answer
 */
function mockScreen(wide: boolean) {
	const listeners = new Set<() => void>();
	const query = {
		matches: wide,
		addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
		removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
	};
	vi.stubGlobal("matchMedia", () => query);
	return {
		listeners,
		resize: (next: boolean) => {
			query.matches = next;
			act(() => listeners.forEach((listener) => listener()));
		},
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("DateRangePicker", () => {
	it("names the trigger with both the label and the range", () => {
		const { rerender } = render(<DateRangePicker aria-label="Trip" defaultValue={RANGE} />);
		expect(
			screen.getByRole("button", { name: "Trip, Dec 3, 2026 – Dec 9, 2026" }),
		).toBeInTheDocument();
		rerender(
			<>
				<span id="trip">Travel</span>
				<DateRangePicker aria-labelledby="trip" value={null} />
			</>,
		);
		expect(screen.getByRole("button", { name: "Travel Pick a date range" })).toBeInTheDocument();
	});

	it("reports only the finished range, closes and returns focus", async () => {
		const onValueChange = vi.fn();
		render(
			<DateRangePicker aria-label="Trip" defaultValue={RANGE} onValueChange={onValueChange} />,
		);
		await open();
		await userEvent.click(day("Monday, December 14, 2026"));
		expect(onValueChange).not.toHaveBeenCalled();
		expect(screen.getByText("Dec 14, 2026 – …")).toBeInTheDocument();
		await userEvent.click(day("Friday, December 18, 2026"));
		expect(onValueChange.mock.calls).toEqual([
			[{ from: new Date(2026, 11, 14), to: new Date(2026, 11, 18) }],
		]);
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.getByRole("button")).toHaveFocus();
		expect(screen.getByRole("button")).toHaveTextContent("Dec 14, 2026 – Dec 18, 2026");
	});

	it("orders the ends when the second click is earlier", async () => {
		const onValueChange = vi.fn();
		render(<DateRangePicker defaultValue={RANGE} onValueChange={onValueChange} />);
		await open();
		await userEvent.click(day("Friday, December 18, 2026"));
		await userEvent.click(day("Monday, December 14, 2026"));
		expect(onValueChange).toHaveBeenCalledWith({
			from: new Date(2026, 11, 14),
			to: new Date(2026, 11, 18),
		});
	});

	it("allows a one-day range", async () => {
		const onValueChange = vi.fn();
		render(<DateRangePicker defaultValue={RANGE} onValueChange={onValueChange} />);
		await open();
		await userEvent.dblClick(day("Monday, December 14, 2026"));
		const only = new Date(2026, 11, 14);
		expect(onValueChange).toHaveBeenCalledWith({ from: only, to: only });
	});

	it("keeps the previous range when closed half way", async () => {
		const onValueChange = vi.fn();
		render(<DateRangePicker defaultValue={RANGE} onValueChange={onValueChange} />);
		await open();
		await userEvent.click(day("Monday, December 14, 2026"));
		await userEvent.keyboard("{Escape}");
		expect(onValueChange).not.toHaveBeenCalled();
		expect(screen.getByRole("button")).toHaveTextContent("Dec 3, 2026 – Dec 9, 2026");
	});

	it("moves between days with the arrow keys and picks with Enter", async () => {
		const onValueChange = vi.fn();
		render(<DateRangePicker defaultValue={RANGE} onValueChange={onValueChange} />);
		await open();
		expect(day("Thursday, December 3, 2026")).toHaveFocus();
		await userEvent.keyboard("{Enter}{ArrowRight}{ArrowDown}{Enter}");
		expect(onValueChange).toHaveBeenCalledWith({
			from: new Date(2026, 11, 3),
			to: new Date(2026, 11, 11),
		});
	});

	it("shows two months on wide screens and one on narrow ones", async () => {
		const media = mockScreen(true);
		const { unmount } = render(<DateRangePicker defaultValue={RANGE} />);
		await open();
		expect(screen.getAllByRole("grid").map((grid) => grid.getAttribute("aria-label"))).toEqual([
			"December 2026",
			"January 2027",
		]);
		media.resize(false);
		expect(screen.getAllByRole("grid")).toHaveLength(1);
		unmount();
		expect(media.listeners.size).toBe(0);
	});

	it("applies presets, marks the active one and disables those out of range", async () => {
		const onValueChange = vi.fn();
		render(
			<DateRangePicker
				defaultValue={RANGE}
				max={new Date(2026, 11, 20)}
				onValueChange={onValueChange}
				presets={[
					{ label: "First week", range: RANGE },
					{
						label: "Mid month",
						range: () => ({ from: new Date(2026, 11, 14, 15), to: new Date(2026, 11, 16, 18) }),
					},
					{ label: "Too late", range: { from: RANGE.from, to: new Date(2026, 11, 21) } },
				]}
			/>,
		);
		await open();
		expect(day("First week")).toHaveAttribute("aria-pressed", "true");
		expect(day("Too late")).toBeDisabled();
		await userEvent.click(day("Mid month"));
		expect(onValueChange).toHaveBeenCalledWith({
			from: new Date(2026, 11, 14),
			to: new Date(2026, 11, 16),
		});
	});

	it("disables days outside min and max", async () => {
		render(
			<DateRangePicker
				defaultValue={RANGE}
				min={new Date(2026, 11, 2, 18)}
				max={new Date(2026, 11, 20)}
			/>,
		);
		await open();
		expect(day("Tuesday, December 1, 2026")).toBeDisabled();
		expect(day("Wednesday, December 2, 2026")).toBeEnabled();
		expect(day("Sunday, December 20, 2026")).toBeEnabled();
		expect(day("Monday, December 21, 2026")).toBeDisabled();
	});

	it("clears the range, and offers no clear button when required", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<DateRangePicker value={RANGE} onValueChange={onValueChange} />);
		await open();
		await userEvent.click(day("Clear"));
		expect(onValueChange).toHaveBeenCalledWith(null);
		rerender(<DateRangePicker value={RANGE} required />);
		await open();
		expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
	});

	it("takes month and day names from the locale", async () => {
		render(<DateRangePicker locale="es-ES" weekStartsOn={1} defaultValue={RANGE} />);
		await open();
		const [grid] = screen.getAllByRole("grid", { name: "diciembre de 2026" });
		expect(within(grid).getAllByRole("columnheader", { hidden: true })[0]).toHaveAttribute(
			"aria-label",
			"lunes",
		);
		expect(day("jueves, 3 de diciembre de 2026")).toBeInTheDocument();
	});

	it("submits both ends", () => {
		const { container } = render(
			<form>
				<DateRangePicker startName="from" endName="to" defaultValue={RANGE} />
			</form>,
		);
		const form = container.querySelector("form");
		const data = new FormData(form ?? undefined);
		expect([data.get("from"), data.get("to")]).toEqual(["2026-12-03", "2026-12-09"]);
	});

	it("does not open when disabled and forwards ref and className", async () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(<DateRangePicker ref={ref} className="custom" disabled />);
		await open();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(ref.current).toBe(screen.getByRole("button"));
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
				<DateRangePicker aria-label="Date" startName="d" value={RANGE} onValueChange={onValueChange} />
			</form>,
		);
		expect(resetForm()).toEqual([["d", "2026-12-03"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("returns to the default without reporting it, unless the reset is cancelled", async () => {
		const onValueChange = vi.fn();
		const cancel = vi.fn((event: React.FormEvent) => event.preventDefault());
		const field = (
			<DateRangePicker aria-label="Date" startName="d" defaultValue={RANGE} onValueChange={onValueChange} />
		);
		const { rerender } = render(
			<form aria-label="f" onReset={cancel}>
				{field}
			</form>,
		);
		await open();
		await userEvent.click(day("Monday, December 14, 2026"));
		await userEvent.click(day("Friday, December 18, 2026"));
		onValueChange.mockClear();
		expect(resetForm()).toEqual([["d", "2026-12-14"]]);
		expect(cancel).toHaveBeenCalledOnce();
		rerender(<form aria-label="f">{field}</form>);
		expect(resetForm()).toEqual([["d", "2026-12-03"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});
});

describe("calendar navigation", () => {
	it("follows right-to-left text around the trigger", async () => {
		render(<DateRangePicker aria-label="Date" defaultValue={RANGE} />);
		const root = screen.getByRole("button").parentElement;
		if (!root) throw new Error("no root");
		root.style.direction = "rtl";
		await open();
		expect(screen.getByRole("dialog")).toHaveAttribute("dir", "rtl");
		const start = document.activeElement?.getAttribute("aria-label");
		await userEvent.keyboard("{ArrowRight}");
		expect(document.activeElement).toHaveAccessibleName("Wednesday, December 2, 2026");
		await userEvent.keyboard("{ArrowLeft}");
		expect(document.activeElement?.getAttribute("aria-label")).toBe(start);
	});

	it("works out preset functions only while open", async () => {
		const range = vi.fn(() => RANGE);
		render(<DateRangePicker aria-label="Trip" presets={[{ label: "Week", range }]} />);
		expect(range).not.toHaveBeenCalled();
		await open();
		expect(range).toHaveBeenCalled();
	});

	it("names the month buttons, with texts that can be translated", async () => {
		const { unmount } = render(<DateRangePicker aria-label="Date" />);
		await open();
		expect(screen.getByRole("button", { name: "Previous month" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Next month" })).toBeInTheDocument();
		unmount();
		render(<DateRangePicker aria-label="Date" previousLabel="Mes anterior" nextLabel="Mes siguiente" />);
		await open();
		expect(screen.getByRole("button", { name: "Mes anterior" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Mes siguiente" })).toBeInTheDocument();
	});
});

describe("DateRangePicker popup name", () => {
	it("comes from the label tied to the trigger, not the placeholder", async () => {
		render(
			<>
				<label htmlFor="when">Time off</label>
				<DateRangePicker id="when" />
			</>,
		);
		await userEvent.click(screen.getByLabelText("Time off"));
		expect(screen.getByRole("dialog", { name: "Time off" })).toBeInTheDocument();
	});
});

describe("DateRangePicker on React 18", () => {
	it("hands the popover a DOM element as its trigger", () => {
		triggerChildren.length = 0;
		render(<DateRangePicker />);
		expect(triggerChildren.length).toBeGreaterThan(0);
		expect(new Set(triggerChildren)).toEqual(new Set(["button"]));
	});
});
