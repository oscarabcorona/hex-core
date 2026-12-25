import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Schedule, type ScheduleEvent } from "./schedule.js";

const DAY = new Date(2026, 11, 24);
const at = (hour: number, minute = 0, day = 24) => new Date(2026, 11, day, hour, minute);
const EVENTS: ScheduleEvent[] = [
	{ id: "standup", title: "Standup", start: at(9), end: at(9, 30) },
	{ id: "review", title: "Review", start: at(13), end: at(14), tone: "chart-2" },
	{ id: "fair", title: "Fair", start: at(0, 0, 22), end: at(0, 0, 25), allDay: true },
];
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const cell = (name: string) => screen.getByRole("gridcell", { name });

afterEach(() => {
	vi.useRealTimers();
});

describe("Schedule", () => {
	it("shows the week around the date with every event described in full", () => {
		render(
			<Schedule
				aria-label="Team"
				defaultDate={DAY}
				now={at(10)}
				events={EVENTS}
				onEventClick={() => {}}
			/>,
		);
		expect(screen.getByRole("group", { name: "Team" })).toBeInTheDocument();
		expect(screen.getByText("Dec 20, 2026 – Dec 26, 2026")).toBeInTheDocument();
		expect(button("Standup, 9:00 AM – 9:30 AM, Thursday, December 24, 2026")).toBeInTheDocument();
		expect(
			within(screen.getByRole("list", { name: "All day" })).getByRole("button", {
				name: "Fair, Tuesday, December 22, 2026 – Thursday, December 24, 2026, All day",
			}),
		).toBeInTheDocument();
	});

	it("reports event clicks by pointer and keyboard", async () => {
		const onEventClick = vi.fn();
		render(<Schedule defaultDate={DAY} events={EVENTS} onEventClick={onEventClick} />);
		await userEvent.click(button(/^Review/));
		expect(onEventClick).toHaveBeenLastCalledWith(EVENTS[1]);
		button(/^Standup/).focus();
		await userEvent.keyboard("{Enter}");
		expect(onEventClick).toHaveBeenLastCalledWith(EVENTS[0]);
	});

	it("shows events as described text without a click handler, in a focusable area", () => {
		render(<Schedule defaultDate={DAY} events={EVENTS} />);
		expect(screen.queryByRole("button", { name: /^Standup/ })).toBeNull();
		expect(
			screen.getByText("Standup, 9:00 AM – 9:30 AM, Thursday, December 24, 2026"),
		).toBeInTheDocument();
		expect(screen.queryByRole("grid")).toBeNull();
		expect(screen.getByRole("region")).toHaveAttribute("tabindex", "0");
	});

	it("selects a slot by click", async () => {
		const onSlotSelect = vi.fn();
		render(
			<Schedule defaultDate={DAY} events={[]} onSlotSelect={onSlotSelect} slotMinutes={60} />,
		);
		await userEvent.click(cell("Tuesday, December 22, 2026, 3:00 PM"));
		expect(onSlotSelect.mock.calls).toEqual([
			[{ start: at(15, 0, 22), end: at(16, 0, 22), allDay: false }],
		]);
	});

	it("walks slots with the keyboard and selects with Enter", async () => {
		const onSlotSelect = vi.fn();
		render(
			<Schedule
				defaultDate={DAY}
				events={[]}
				onSlotSelect={onSlotSelect}
			/>,
		);
		cell("Thursday, December 24, 2026, 8:00 AM").focus();
		await userEvent.keyboard("{ArrowDown}{ArrowRight}");
		expect(cell("Friday, December 25, 2026, 8:30 AM")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onSlotSelect).toHaveBeenCalledWith({
			start: at(8, 30, 25),
			end: at(9, 0, 25),
			allDay: false,
		});
	});

	it("walks into the next week and back with the keyboard", async () => {
		const onDateChange = vi.fn();
		render(<Schedule defaultDate={DAY} events={[]} onSlotSelect={() => {}} onDateChange={onDateChange} />);
		cell("Thursday, December 24, 2026, 8:00 AM").focus();
		await userEvent.keyboard("{ArrowDown}{Home}{ArrowUp}");
		expect(cell("Sunday, December 20, 2026, 8:00 AM")).toHaveFocus();
		await userEvent.keyboard("{End}{ArrowRight}");
		expect(cell("Sunday, December 27, 2026, 8:00 AM")).toHaveFocus();
		expect(onDateChange).toHaveBeenLastCalledWith(new Date(2026, 11, 27));
		await userEvent.keyboard("{PageUp}{Control>}{Home}{/Control}");
		expect(cell("Sunday, December 20, 2026, 12:00 AM")).toHaveFocus();
	});

	it("has a single tab stop among the slots", () => {
		render(<Schedule defaultDate={DAY} events={[]} onSlotSelect={() => {}} />);
		const stops = screen.getAllByRole("gridcell").filter((slot) => slot.tabIndex === 0);
		expect(stops).toEqual([cell("Thursday, December 24, 2026, 8:00 AM")]);
	});

	it("goes to the previous and next period and back to today", async () => {
		render(<Schedule defaultDate={DAY} defaultView="day" now={DAY} events={[]} />);
		await userEvent.click(button("Next"));
		expect(screen.getByText("Friday, December 25, 2026")).toBeInTheDocument();
		await userEvent.click(button("Previous"));
		await userEvent.click(button("Previous"));
		expect(screen.getByText("Wednesday, December 23, 2026")).toBeInTheDocument();
		await userEvent.click(button("Today"));
		expect(screen.getByText("Thursday, December 24, 2026")).toBeInTheDocument();
	});

	it("does not skip a short month when paging from the 31st", async () => {
		render(<Schedule defaultDate={new Date(2026, 0, 31)} defaultView="month" events={[]} />);
		await userEvent.click(button("Next"));
		expect(screen.getByRole("grid", { name: "February 2026" })).toBeInTheDocument();
	});

	it("switches views, controlled and uncontrolled", async () => {
		const onViewChange = vi.fn();
		const { rerender } = render(
			<Schedule defaultDate={DAY} events={[]} onViewChange={onViewChange} />,
		);
		await userEvent.click(screen.getByRole("radio", { name: "Month" }));
		expect(onViewChange).toHaveBeenCalledWith("month");
		expect(screen.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
		rerender(<Schedule date={DAY} view="day" events={[]} />);
		await userEvent.click(screen.getByRole("radio", { name: "Month" }));
		await userEvent.click(button("Next"));
		expect(screen.getByText("Thursday, December 24, 2026")).toBeInTheDocument();
	});

	it("marks today and draws the current time", () => {
		const { container } = render(
			<Schedule defaultDate={DAY} events={[]} now={at(12)} />,
		);
		expect(container.querySelector('[aria-current="date"]')).toHaveTextContent("Thu 24");
		expect(container.querySelector("[data-schedule-now]")).toHaveStyle({ top: "50%" });
	});

	it("follows the live clock and stops when unmounted", () => {
		vi.useFakeTimers({ now: at(12) });
		const { container, unmount } = render(<Schedule defaultDate={DAY} events={[]} />);
		expect(container.querySelector("[data-schedule-now]")).toHaveStyle({ top: "50%" });
		unmount();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("uses the locale, clock style, week start and labels", () => {
		render(
			<Schedule
				defaultDate={DAY}
				events={EVENTS}
				locale="es-ES"
				hourCycle="h23"
				weekStartsOn={1}
				labels={{ today: "Hoy" }}
				onSlotSelect={() => {}}
				onEventClick={() => {}}
			/>,
		);
		expect(button("Hoy")).toBeInTheDocument();
		expect(screen.getAllByRole("gridcell")[0]).toHaveAccessibleName(
			"lunes, 21 de diciembre de 2026, 0:00",
		);
		expect(button(/^Review, 13:00 – 14:00, jueves, 24 de diciembre de 2026$/)).toBeInTheDocument();
	});

	it("forwards ref and className", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<Schedule ref={ref} className="custom" defaultDate={DAY} events={[]} />);
		expect(ref.current).toHaveClass("custom");
	});
});

describe("Schedule month view", () => {
	it("repeats a multi-day event in each day but keeps one tab stop", () => {
		render(
			<Schedule defaultDate={DAY} defaultView="month" events={EVENTS} onEventClick={() => {}} />,
		);
		const pieces = screen.getAllByRole("button", { name: /^Fair/ });
		expect(pieces.map((piece) => piece.tabIndex)).toEqual([0, -1, -1]);
	});

	it("collapses events past the limit and opens the day", async () => {
		const events = Array.from({ length: 5 }, (_, index) => ({
			id: String(index),
			title: `Event ${index}`,
			start: at(8 + index),
			end: at(9 + index),
		}));
		render(<Schedule defaultDate={DAY} defaultView="month" events={events} maxEventsPerDay={2} />);
		expect(screen.queryByText("Event 2")).toBeNull();
		await userEvent.click(button("+3 more, Thursday, December 24, 2026"));
		expect(screen.getByText("Event 4")).toBeInTheDocument();
		expect(screen.getByText("Thursday, December 24, 2026")).toBeInTheDocument();
	});

	it("moves by day, week and month with the keyboard and selects a whole day", async () => {
		const onSlotSelect = vi.fn();
		render(
			<Schedule
				defaultDate={DAY}
				defaultView="month"
				events={[]}
				onSlotSelect={onSlotSelect}
			/>,
		);
		button("Thursday, December 24, 2026").focus();
		await userEvent.keyboard("{ArrowRight}{ArrowUp}");
		expect(button("Friday, December 18, 2026")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onSlotSelect).toHaveBeenCalledWith({
			start: new Date(2026, 11, 18),
			end: new Date(2026, 11, 19),
			allDay: true,
		});
		await userEvent.keyboard("{Home}{ArrowLeft}");
		expect(button("Saturday, December 12, 2026")).toHaveFocus();
		await userEvent.keyboard("{PageDown}{ArrowDown}{End}");
		expect(button("Saturday, January 23, 2027")).toHaveFocus();
	});

	it("opens the day on click when slots are not selectable", async () => {
		render(<Schedule defaultDate={DAY} defaultView="month" events={[]} />);
		await userEvent.click(button("Friday, December 18, 2026"));
		expect(screen.getByRole("radio", { name: "Day" })).toBeChecked();
		expect(screen.getByText("Friday, December 18, 2026")).toBeInTheDocument();
	});
});

describe("server rendering", () => {
	it("hydrates cleanly when the week changes between the server and the browser", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2027, 0, 2, 23, 30));
		const element = <Schedule aria-label="Team" events={[]} />;
		const host = document.createElement("div");
		host.innerHTML = renderToString(element);
		document.body.append(host);
		vi.setSystemTime(new Date(2027, 0, 3, 1, 0));
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, element, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		expect(within(host).getByText("Jan 3, 2027 – Jan 9, 2027")).toBeInTheDocument();
		onError.mockRestore();
		act(() => root.unmount());
		host.remove();
	});

	it("puts the calendar in the server HTML when the date is given", () => {
		expect(renderToString(<Schedule defaultDate={DAY} events={EVENTS} />)).toContain("Dec 20, 2026");
	});
});

describe("a server in another time zone", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it.each(["day", "week", "month"] as const)("shows the browser's times in %s view", async (view) => {
		const call: ScheduleEvent = {
			id: "call",
			title: "Call",
			start: new Date("2026-12-24T14:00:00Z"),
			end: new Date("2026-12-24T15:00:00Z"),
		};
		const element = (
			<Schedule
				defaultDate={new Date("2026-12-24T12:00:00Z")}
				defaultView={view}
				now={new Date("2026-12-24T16:00:00Z")}
				events={[call]}
				onSlotSelect={() => {}}
			/>
		);
		vi.stubEnv("TZ", "UTC");
		const host = document.createElement("div");
		host.innerHTML = renderToString(element);
		expect(host.textContent).toContain("2:00 PM");
		document.body.append(host);
		vi.stubEnv("TZ", "America/New_York");
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, element, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		const chip = within(host).getByTitle("Call, 9:00 AM – 10:00 AM, Thursday, December 24, 2026");
		expect(chip).toHaveTextContent("9:00 AM");
		expect(chip).not.toHaveTextContent("2:00 PM");
		if (view !== "month") {
			expect(chip.closest("li")).toHaveStyle({ top: "37.5%" });
			expect(host.querySelector("[data-schedule-now]")).toHaveStyle({ top: `${(11 / 24) * 100}%` });
		}
		onError.mockRestore();
		act(() => root.unmount());
		host.remove();
	});

	it("shows the browser's day when it is not the server's", async () => {
		const element = <Schedule date={new Date("2026-12-24T02:00:00Z")} view="day" events={[]} />;
		vi.stubEnv("TZ", "UTC");
		const host = document.createElement("div");
		host.innerHTML = renderToString(element);
		document.body.append(host);
		vi.stubEnv("TZ", "America/New_York");
		const root = await act(async () => hydrateRoot(host, element));
		expect(within(host).getByText("Wednesday, December 23, 2026")).toBeInTheDocument();
		act(() => root.unmount());
		host.remove();
	});
});

describe("right to left", () => {
	it.each(["week", "month"] as const)("moves forward with the left arrow in %s view", async (view) => {
		const onDateChange = vi.fn();
		render(
			<div dir="rtl" style={{ direction: "rtl" }}>
				<Schedule
					defaultDate={DAY}
					view={view}
					events={[]}
					onSlotSelect={() => {}}
					onDateChange={onDateChange}
				/>
			</div>,
		);
		act(() => screen.getByRole("grid").querySelector<HTMLElement>('[tabindex="0"]')?.focus());
		await userEvent.keyboard("{ArrowLeft}");
		expect(onDateChange.mock.lastCall?.[0].getDate()).toBe(25);
		await userEvent.keyboard("{ArrowRight}{ArrowRight}");
		expect(onDateChange.mock.lastCall?.[0].getDate()).toBe(23);
	});
});

describe("event names", () => {
	it.each(["week", "month"] as const)("contain the text on screen in %s view", (view) => {
		const late: ScheduleEvent = { id: "x", title: "Deploy", start: at(22), end: at(2, 0, 25) };
		render(
			<Schedule defaultDate={DAY} view={view} events={[...EVENTS, late]} onEventClick={() => {}} />,
		);
		const words = (text: string | null) => (text ?? "").replace(/[\p{P}\s]+/gu, " ").trim();
		const chips = screen.getAllByRole("button", { name: /^(Standup|Review|Fair|Deploy)/ });
		expect(chips.some((chip) => chip.textContent?.includes(":00"))).toBe(true);
		for (const chip of chips) {
			expect(words(chip.getAttribute("aria-label"))).toContain(words(chip.textContent));
		}
	});
});

describe("opening a day from the month view", () => {
	it.each(["Thursday, December 24, 2026", /^\+2 more, Thursday/])(
		"keeps keyboard focus without onSlotSelect: %s",
		async (name) => {
			render(<Schedule defaultDate={DAY} defaultView="month" events={EVENTS} maxEventsPerDay={1} />);
			button(name).focus();
			await userEvent.keyboard("{Enter}");
			expect(screen.getByRole("region", { name: "Thursday, December 24, 2026" })).toHaveFocus();
		},
	);
});

describe("whole days around a midnight clock change", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("selects days that start and end at midnight", async () => {
		vi.stubEnv("TZ", "America/Santiago");
		const onSlotSelect = vi.fn();
		render(
			<Schedule defaultDate={new Date(2026, 8, 1)} defaultView="month" events={[]} onSlotSelect={onSlotSelect} />,
		);
		await userEvent.click(button("Sunday, September 13, 2026"));
		expect(onSlotSelect).toHaveBeenLastCalledWith({
			start: new Date(2026, 8, 13),
			end: new Date(2026, 8, 14),
			allDay: true,
		});
		await userEvent.click(button("Sunday, September 6, 2026"));
		expect(onSlotSelect.mock.lastCall?.[0].end).toEqual(new Date(2026, 8, 7));
	});
});

describe("runtimes that write dates differently", () => {
	it.each(["day", "week", "month"] as const)("hydrates the %s view without errors", async (view) => {
		// Another locale stands in for a browser that writes the same one differently.
		const schedule = (locale: string) => (
			<Schedule
				defaultDate={DAY}
				defaultView={view}
				now={at(10)}
				events={EVENTS}
				maxEventsPerDay={1}
				locale={locale}
				onSlotSelect={() => {}}
			/>
		);
		const host = document.createElement("div");
		host.innerHTML = renderToString(schedule("en-US"));
		document.body.append(host);
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, schedule("ja-JP"), { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		onError.mockRestore();
		act(() => root.unmount());
		host.remove();
	});
});
