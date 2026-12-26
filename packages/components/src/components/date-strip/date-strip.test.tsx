import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateStrip } from "./date-strip.js";

/** A Tuesday. */
const NOW = new Date(2026, 11, 22, 10);
const dec = (day: number) => new Date(2026, 11, day);
const day = (name: string | RegExp) => screen.getByRole("button", { name });
const chosen = () => screen.queryByRole("button", { pressed: true });
const focused = () => document.activeElement?.querySelector(".sr-only")?.textContent;

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	document.documentElement.removeAttribute("dir");
});

describe("DateStrip", () => {
	it("starts today and names every day in full", () => {
		render(<DateStrip aria-label="Day" now={NOW} days={10} />);
		expect(screen.getByRole("grid", { name: "Day" })).toBeInTheDocument();
		expect(screen.getAllByRole("gridcell")).toHaveLength(10);
		expect(day("Tuesday, December 22, 2026")).toHaveAttribute("aria-current", "date");
		expect(screen.getByText("December 2026")).toBeInTheDocument();
		expect(chosen()).toBeNull();
	});

	it("reports the local midnight of the chosen day, once", async () => {
		const onValueChange = vi.fn();
		render(<DateStrip now={NOW} onValueChange={onValueChange} />);
		await userEvent.click(day(/December 24/));
		await userEvent.click(day(/December 24/));
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(dec(24));
		expect(chosen()).toHaveAccessibleName(/December 24/);
		expect(screen.getByRole("gridcell", { selected: true })).toContainElement(chosen());
	});

	it("leaves a controlled day to its parent", async () => {
		const { rerender } = render(<DateStrip now={NOW} value={dec(23)} />);
		await userEvent.click(day(/December 24/));
		expect(chosen()).toHaveAccessibleName(/December 23/);
		rerender(<DateStrip now={NOW} value={null} />);
		expect(chosen()).toBeNull();
	});

	it("keeps a closed day reachable, says why, and does not choose it", async () => {
		const onValueChange = vi.fn();
		render(
			<DateStrip
				now={NOW}
				onValueChange={onValueChange}
				closed={(date) => (date.getDate() === 25 ? "Public holiday" : date.getDay() === 0)}
			/>,
		);
		const holiday = day("Friday, December 25, 2026, Closed: Public holiday");
		expect(holiday).toHaveAttribute("aria-disabled", "true");
		expect(day("Sunday, December 27, 2026, Closed")).toBeInTheDocument();
		await userEvent.click(holiday);
		expect(onValueChange).not.toHaveBeenCalled();
		expect(screen.getByRole("status")).toHaveTextContent("Friday, December 25, 2026: Public holiday");
		await userEvent.click(day(/December 24/));
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it("shows and reads a mark or count", () => {
		render(
			<DateStrip
				now={NOW}
				mark={(date) => {
					if (date.getDate() === 23) return { count: 3, label: "3 free times" };
					return date.getDate() === 24 ? { count: 120, label: "120 free times" } : null;
				}}
			/>,
		);
		expect(day("Wednesday, December 23, 2026, 3 free times")).toHaveTextContent(/3 free timesWed233$/);
		expect(day(/120 free times/)).toHaveTextContent(/99\+$/);
	});

	it("moves by day, by week and to the ends of the week with the keys", async () => {
		const onValueChange = vi.fn();
		render(<DateStrip now={NOW} onValueChange={onValueChange} />);
		await userEvent.tab();
		await userEvent.tab();
		await userEvent.tab();
		expect(focused()).toBe("Tuesday, December 22, 2026");
		await userEvent.keyboard("{ArrowLeft}");
		expect(focused()).toBe("Tuesday, December 22, 2026");
		await userEvent.keyboard("{ArrowRight}");
		expect(focused()).toBe("Wednesday, December 23, 2026");
		await userEvent.keyboard("{PageDown}");
		expect(focused()).toBe("Wednesday, December 30, 2026");
		await userEvent.keyboard("{Home}");
		expect(focused()).toBe("Sunday, December 27, 2026");
		await userEvent.keyboard("{End}");
		expect(focused()).toBe("Saturday, January 2, 2027");
		await userEvent.keyboard("{PageUp}{ArrowUp}");
		expect(focused()).toBe("Saturday, December 26, 2026");
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(dec(26));
		expect(screen.getAllByRole("button").filter((node) => node.closest("[role=grid]") && node.tabIndex === 0)).toHaveLength(1);
	});

	it("goes on without an end, and stops at the last of a fixed number of days", async () => {
		const { unmount } = render(<DateStrip now={NOW} />);
		day(/December 22/).focus();
		await userEvent.keyboard("{PageDown>10/}");
		expect(focused()).toBe("Tuesday, March 2, 2027");
		unmount();
		render(<DateStrip now={NOW} days={10} />);
		day(/December 22/).focus();
		await userEvent.keyboard("{PageDown}{PageDown}{ArrowRight}");
		expect(focused()).toBe("Thursday, December 31, 2026");
	});

	it("follows the reading direction", async () => {
		document.documentElement.dir = "rtl";
		render(
			<div style={{ direction: "rtl" }}>
				<DateStrip now={NOW} />
			</div>,
		);
		day(/December 22/).focus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(focused()).toBe("Wednesday, December 23, 2026");
	});

	it("goes week by week with the arrow buttons", async () => {
		const onVisibleChange = vi.fn();
		render(<DateStrip now={NOW} days={14} onVisibleChange={onVisibleChange} />);
		expect(onVisibleChange).toHaveBeenLastCalledWith(dec(22), dec(28));
		expect(day("Previous week")).toHaveAttribute("aria-disabled", "true");
		await userEvent.click(day("Previous week"));
		expect(onVisibleChange).toHaveBeenCalledTimes(1);
		await userEvent.click(day("Next week"));
		// The next week begins on Sunday; a view of it skips no day.
		expect(onVisibleChange).toHaveBeenLastCalledWith(dec(27), new Date(2027, 0, 2));
		expect(screen.getByText("December 2026 – January 2027")).toBeInTheDocument();
		expect(day(/December 27/)).toHaveAttribute("tabindex", "0");
		await userEvent.click(day("Next week"));
		expect(day("Next week")).toHaveAttribute("aria-disabled", "true");
		expect(day("Next week")).toHaveFocus();
		expect(onVisibleChange).toHaveBeenLastCalledWith(dec(29), new Date(2027, 0, 4));
	});

	it("shows a day chosen from outside", () => {
		const onVisibleChange = vi.fn();
		const props = { now: NOW, onVisibleChange };
		const { rerender } = render(<DateStrip {...props} value={dec(23)} />);
		rerender(<DateStrip {...props} value={new Date(2027, 1, 10, 15)} />);
		expect(chosen()).toHaveAccessibleName("Wednesday, February 10, 2027");
		expect(onVisibleChange).toHaveBeenLastCalledWith(new Date(2027, 1, 7), new Date(2027, 1, 13));
	});

	describe("with a layout", () => {
		// Lays the days out in cells of 50 pixels, and follows the scroll.
		const layout = () => {
			const state = { scrolled: 0, shown: true, resize: () => {} };
			vi.stubGlobal(
				"ResizeObserver",
				class {
					constructor(callback: () => void) {
						state.resize = callback;
					}
					readonly observe = () => {};
					readonly unobserve = () => {};
					readonly disconnect = () => {};
				},
			);
			vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
				if (!state.shown) return new DOMRect(0, 0, 0, 0);
				const index = this.getAttribute("data-day-index");
				return index === null
					? new DOMRect(0, 0, 350, 80)
					: new DOMRect(Number(index) * 50 - state.scrolled, 0, 50, 80);
			});
			const scrollTo = vi.fn((options?: ScrollToOptions | number) => {
				if (typeof options === "object") state.scrolled = options.left ?? 0;
			});
			vi.spyOn(Element.prototype, "scrollTo").mockImplementation(scrollTo);
			vi.spyOn(Element.prototype, "scrollLeft", "get").mockImplementation(() => state.scrolled);
			return { state, scrollTo };
		};
		const scroller = () => {
			const node = screen.getByRole("grid").parentElement;
			if (!node) throw new Error("no scroller");
			return node;
		};

		it("scrolls by the width of the days, and learns the week from a swipe", () => {
			vi.useFakeTimers();
			const { state, scrollTo } = layout();
			const onVisibleChange = vi.fn();
			render(<DateStrip now={NOW} from={dec(1)} onVisibleChange={onVisibleChange} />);
			// Opens on the week of today, in place.
			expect(scrollTo).toHaveBeenLastCalledWith({ left: 19 * 50, behavior: "instant" });
			fireEvent.click(day("Next week"));
			expect(scrollTo).toHaveBeenLastCalledWith({ left: 26 * 50, behavior: "auto" });
			for (const reached of [30, 60, 90]) {
				state.scrolled = reached * 50;
				fireEvent.scroll(scroller());
				// There is always more to swipe to.
				expect(scroller().querySelector(`[data-day-index="${reached + 13}"]`)).not.toBeNull();
			}
			act(() => {
				vi.advanceTimersByTime(200);
			});
			expect(onVisibleChange).toHaveBeenLastCalledWith(new Date(2027, 1, 29), new Date(2027, 2, 7));
			expect(screen.getAllByRole("gridcell").length).toBeLessThan(90);
		});

		it("shows the right week when it first appears hidden, and when it is hidden later", () => {
			const { state, scrollTo } = layout();
			state.shown = false;
			render(<DateStrip now={NOW} from={dec(1)} />);
			expect(scrollTo).not.toHaveBeenCalled();
			act(() => {
				state.shown = true;
				state.resize();
			});
			expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: 19 * 50, behavior: "instant" });
			act(() => {
				state.shown = false;
				state.resize();
			});
			// The browser forgets the scroll position of a hidden box.
			state.scrolled = 0;
			act(() => {
				state.shown = true;
				state.resize();
			});
			expect(scrollTo).toHaveBeenCalledTimes(2);
			expect(state.scrolled).toBe(19 * 50);
		});
	});

	it.each([
		["ten years", new Date(2036, 11, 24)],
		["thousands of years", new Date(9999, 11, 30)],
	])("draws only the days near a day %s away", async (_, far) => {
		const onVisibleChange = vi.fn();
		render(<DateStrip now={NOW} value={far} onVisibleChange={onVisibleChange} />);
		expect(screen.getAllByRole("gridcell").length).toBeLessThan(100);
		expect(chosen()).toHaveAttribute("tabindex", "0");
		expect(onVisibleChange.mock.lastCall?.[0].getFullYear()).toBe(far.getFullYear());
		chosen()?.focus();
		await userEvent.keyboard("{PageUp}");
		expect(focused()).toContain(`December ${far.getDate() - 7}, ${far.getFullYear()}`);
	});

	it("comes back to the last days when there are fewer", () => {
		const onVisibleChange = vi.fn();
		const props = { now: NOW, onVisibleChange };
		const { rerender } = render(<DateStrip {...props} days={60} defaultValue={new Date(2027, 1, 1)} />);
		rerender(<DateStrip {...props} days={10} />);
		expect(screen.getByText("December 2026")).toBeInTheDocument();
		expect(onVisibleChange).toHaveBeenLastCalledWith(dec(25), dec(31));
		expect(screen.getAllByRole("gridcell")).toHaveLength(10);
	});

	it("speaks the locale and starts its week", async () => {
		render(<DateStrip now={NOW} locale="de-DE" labels={{ nextWeek: "Nächste Woche" }} />);
		expect(day("Dienstag, 22. Dezember 2026")).toHaveTextContent(/Di22$/);
		day(/22\. Dezember/).focus();
		await userEvent.keyboard("{End}");
		expect(focused()).toBe("Sonntag, 27. Dezember 2026");
		expect(day("Nächste Woche")).toBeInTheDocument();
	});

	it("moves today at midnight", () => {
		vi.useFakeTimers({ now: new Date(2026, 11, 22, 23, 59, 30) });
		render(<DateStrip />);
		expect(day(/December 22/)).toHaveAttribute("aria-current", "date");
		act(() => {
			vi.advanceTimersByTime(60_000);
		});
		expect(day(/December 23/)).toHaveAttribute("aria-current", "date");
		expect(screen.queryByRole("button", { name: /December 22/ })).toBeNull();
	});

	it.each([
		// Each strip spans both a clock change and the ends of a month.
		["America/New_York", new Date(Date.UTC(2026, 2, 5, 12)), "Sunday, March 8, 2026", "Monday, March 9, 2026"],
		["America/New_York", new Date(Date.UTC(2026, 9, 29, 12)), "Sunday, November 1, 2026", "Monday, November 2, 2026"],
		["Pacific/Auckland", new Date(Date.UTC(2026, 8, 24, 0)), "Sunday, September 27, 2026", "Monday, September 28, 2026"],
		["Pacific/Auckland", new Date(Date.UTC(2026, 3, 2, 0)), "Sunday, April 5, 2026", "Monday, April 6, 2026"],
		["UTC", new Date(Date.UTC(2026, 2, 5, 12)), "Sunday, March 8, 2026", "Monday, March 9, 2026"],
	])("keeps the days right over the clock change in %s, from %s", async (zone, now, sunday, monday) => {
		vi.stubEnv("TZ", zone);
		const onValueChange = vi.fn((_: Date) => {});
		render(<DateStrip now={now} onValueChange={onValueChange} />);
		const names = screen.getAllByRole("gridcell").map((cell) => cell.querySelector(".sr-only")?.textContent);
		expect(new Set(names).size).toBe(names.length);
		day(sunday).focus();
		await userEvent.keyboard("{ArrowRight}{ArrowLeft}{ArrowRight}{Enter}");
		expect(chosen()).toHaveAccessibleName(monday);
		const picked = onValueChange.mock.lastCall?.[0];
		expect(picked?.toLocaleDateString("en-US", { dateStyle: "full" })).toBe(monday);
		expect([picked?.getHours(), picked?.getMinutes()]).toEqual([0, 0]);
	});

	it("hydrates when the server is a day ahead of the browser", async () => {
		const element = <DateStrip now={new Date("2026-12-24T02:00:00Z")} days={7} />;
		vi.stubEnv("TZ", "UTC");
		const host = document.createElement("div");
		host.innerHTML = renderToString(element);
		document.body.append(host);
		vi.stubEnv("TZ", "America/New_York");
		const onError = vi.spyOn(console, "error").mockImplementation(() => {});
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, element, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
		expect(day("Wednesday, December 23, 2026")).toHaveAttribute("aria-current", "date");
		act(() => root.unmount());
		host.remove();
	});
});
