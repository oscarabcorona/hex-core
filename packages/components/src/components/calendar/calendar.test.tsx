import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Calendar } from "./calendar.js";

const DECEMBER = new Date(2026, 11, 1);

describe("Calendar", () => {
	it("reports the picked day", async () => {
		const onSelect = vi.fn();
		render(<Calendar mode="single" defaultMonth={DECEMBER} onSelect={onSelect} />);
		await userEvent.click(screen.getByRole("button", { name: /December 24/ }));
		expect(onSelect.mock.calls[0]?.[0]).toEqual(new Date(2026, 11, 24));
	});

	it("keeps a width on hidden days, so the first week lines up with the weekdays", () => {
		// December 2026 starts on a Tuesday: two hidden days come before it.
		const { container } = render(
			<Calendar mode="single" defaultMonth={DECEMBER} showOutsideDays={false} />,
		);
		const cells = Array.from(container.querySelectorAll("tbody tr:first-child td"));
		const weekday = container.querySelector("thead th");
		const width = "w-[var(--control-height-sm,2.25rem)]";
		expect(cells).toHaveLength(7);
		expect(cells.slice(0, 2).every((cell) => cell.childElementCount === 0)).toBe(true);
		expect(cells.every((cell) => cell.classList.contains(width))).toBe(true);
		expect(weekday?.classList.contains(width)).toBe(true);
	});

	it("does not cover a selected day's color on hover", () => {
		render(<Calendar mode="single" selected={new Date(2026, 11, 24)} defaultMonth={DECEMBER} />);
		const cell = screen.getByRole("button", { name: /December 24/ }).closest("td");
		expect(cell).toHaveClass("bg-primary", "[&>button:hover]:bg-transparent");
	});

	it("moves with the arrow keys", async () => {
		render(<Calendar mode="single" selected={new Date(2026, 11, 24)} defaultMonth={DECEMBER} />);
		screen.getByRole("button", { name: /December 24/ }).focus();
		await userEvent.keyboard("{ArrowRight}");
		expect(screen.getByRole("button", { name: /December 25/ })).toHaveFocus();
	});
});
