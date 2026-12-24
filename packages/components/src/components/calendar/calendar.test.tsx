import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("Calendar limits and styles", () => {
	it("dims a month arrow that has nowhere to go", () => {
		render(<Calendar mode="single" startMonth={DECEMBER} endMonth={DECEMBER} defaultMonth={DECEMBER} />);
		const next = screen.getByRole("button", { name: /next month/i });
		expect(next).toHaveAttribute("aria-disabled", "true");
		expect(next).toHaveClass("aria-disabled:cursor-not-allowed", "aria-disabled:opacity-30");
	});

	it("mirrors the month arrows in right-to-left pages", () => {
		render(<Calendar mode="single" defaultMonth={DECEMBER} />);
		for (const name of [/previous month/i, /next month/i]) {
			expect(screen.getByRole("button", { name }).querySelector("svg")).toHaveClass(
				"rtl:-scale-y-100",
			);
		}
	});

	it("keeps the dropdown arrow on the line of its label", () => {
		const { container } = render(
			<Calendar mode="single" defaultMonth={DECEMBER} captionLayout="dropdown" />,
		);
		const label = container.querySelector("select + span");
		expect(label).toHaveClass("inline-flex", "items-center");
	});

	it("is as wide as its days, unless className says otherwise", () => {
		const { container, rerender } = render(<Calendar mode="single" defaultMonth={DECEMBER} />);
		expect(container.querySelector("[data-mode]")).toHaveClass("w-fit");
		rerender(<Calendar mode="single" defaultMonth={DECEMBER} className="w-full" />);
		expect(container.querySelector("[data-mode]")).not.toHaveClass("w-fit");
	});

	it("keeps the selection visible in high contrast mode", () => {
		render(<Calendar mode="single" selected={new Date(2026, 11, 24)} defaultMonth={DECEMBER} />);
		expect(screen.getByRole("button", { name: /December 24/ }).closest("td")).toHaveClass(
			"forced-colors:!bg-[Highlight]",
			"forced-colors:!text-[HighlightText]",
			"forced-colors:forced-color-adjust-none",
		);
	});
});

describe("Calendar server rendering", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	/** Render at one moment, hydrate at another. @returns The markup and today's cells */
	const hydrate = async (element: React.ReactElement, server: Date, browser: Date) => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(server);
		const host = document.createElement("div");
		host.innerHTML = renderToString(element);
		const markup = host.innerHTML;
		document.body.append(host);
		vi.setSystemTime(browser);
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, element, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		const today = Array.from(host.querySelectorAll<HTMLElement>("[data-today]"), (cell) => cell.dataset.day);
		const result = { markup, today, html: host.innerHTML };
		act(() => root.unmount());
		host.remove();
		return result;
	};

	it("marks the browser's today, not the server's", async () => {
		const { markup, today } = await hydrate(
			<Calendar mode="single" defaultMonth={DECEMBER} />,
			new Date(2026, 11, 24, 1),
			new Date(2026, 11, 23, 23),
		);
		expect(markup).not.toContain("data-today");
		expect(markup).toContain("December 2026");
		expect(today).toEqual(["2026-12-23"]);
	});

	it("opens on the browser's month when no month is given", async () => {
		const { markup, today, html } = await hydrate(
			<Calendar mode="single" />,
			new Date(2027, 0, 1, 1),
			new Date(2026, 11, 31, 23),
		);
		expect(markup).toMatch(/class="rdp-root [^"]*invisible"/);
		expect(today).toEqual(["2026-12-31"]);
		expect(html).toContain("December 2026");
	});

	it("keeps a year dropdown on the given month", async () => {
		const { markup } = await hydrate(
			<Calendar mode="single" defaultMonth={DECEMBER} captionLayout="dropdown" />,
			new Date(2026, 11, 24),
			new Date(2026, 11, 24),
		);
		expect(markup).toContain('data-day="2026-12-24"');
	});
});
