// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateStrip } from "../date-strip/date-strip.js";
import { SlotPicker, type SlotPickerSlot } from "./slot-picker.js";

const DAY = new Date(2026, 11, 24);
const at = (hour: number, minute = 0, day = 24) => new Date(2026, 11, day, hour, minute);
const SLOTS: SlotPickerSlot[] = [
	{ id: "evening", start: at(17) },
	{ id: "nine", start: at(9) },
	{ id: "ten", start: at(10), state: "few", left: 2 },
	{ id: "eleven", start: at(11), state: "taken" },
	{ id: "noon", start: at(12) },
];
const radio = (name: string) => screen.getByRole("radio", { name });
const box = (name: string) => screen.getByRole("checkbox", { name });

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe("SlotPicker", () => {
	it("groups the times by part of the day, in order", () => {
		render(<SlotPicker aria-label="Time" slots={SLOTS} />);
		const group = screen.getByRole("radiogroup", { name: "Time" });
		expect(within(group).getAllByRole("group").map((node) => node.textContent)).toEqual([
			"Morning9:00 AM10:00 AM2 left11:00 AMTaken",
			"Afternoon12:00 PM",
			"Evening5:00 PM",
		]);
		expect(radio("10:00 AM, 2 left")).toBeEnabled();
		expect(radio("11:00 AM, Taken")).toBeDisabled();
	});

	it("takes own groups, or none", () => {
		const { rerender } = render(<SlotPicker slots={SLOTS} groupBy={(slot) => (slot.id === "nine" ? "Early" : "Later")} />);
		expect(screen.getAllByRole("group").map((node) => within(node).getAllByRole("radio").length)).toEqual([1, 4]);
		expect(screen.getByRole("group", { name: "Early" })).toBeInTheDocument();
		rerender(<SlotPicker slots={SLOTS} groupBy="none" />);
		expect(screen.queryByRole("group")).toBeNull();
	});

	it("chooses one by click and with the arrow keys, past taken times", async () => {
		const onValueChange = vi.fn();
		render(<SlotPicker slots={SLOTS} onValueChange={onValueChange} />);
		await userEvent.click(radio("10:00 AM, 2 left"));
		expect(onValueChange).toHaveBeenLastCalledWith("ten", SLOTS[2]);
		await userEvent.keyboard("{ArrowRight}");
		expect(radio("12:00 PM")).toBeChecked();
		expect(radio("12:00 PM")).toHaveFocus();
		expect(onValueChange).toHaveBeenLastCalledWith("noon", SLOTS[4]);
		await userEvent.click(radio("11:00 AM, Taken"));
		expect(onValueChange).toHaveBeenCalledTimes(2);
	});

	it("chooses several, with arrow keys to move", async () => {
		const onValueChange = vi.fn();
		render(<SlotPicker multiple slots={SLOTS} defaultValue={["nine"]} onValueChange={onValueChange} />);
		expect(screen.getByRole("group", { name: "Times" })).toBeInTheDocument();
		box("9:00 AM").focus();
		await userEvent.keyboard("{ArrowRight}{ArrowDown}");
		expect(box("12:00 PM")).toHaveFocus();
		await userEvent.keyboard(" ");
		expect(onValueChange).toHaveBeenLastCalledWith(["nine", "noon"]);
		await userEvent.keyboard("{ArrowDown}{ArrowDown} ");
		expect(onValueChange).toHaveBeenLastCalledWith(["noon"]);
		await userEvent.keyboard("{ArrowUp}");
		expect(box("5:00 PM")).toHaveFocus();
	});

	it("follows the clock of the locale, or the one asked for", () => {
		const { rerender } = render(<SlotPicker slots={[{ id: "a", start: at(17), end: at(17, 30) }]} />);
		expect(radio("5:00 PM – 5:30 PM")).toBeInTheDocument();
		rerender(<SlotPicker locale="de-DE" slots={[{ id: "a", start: at(17), end: at(17, 30) }]} />);
		expect(radio("17:00 – 17:30")).toBeInTheDocument();
		rerender(<SlotPicker hourCycle="h23" slots={[{ id: "a", start: at(0, 30) }]} />);
		expect(radio("00:30")).toBeInTheDocument();
	});

	describe("a chosen time that was taken", () => {
		const alert = () => screen.getByRole("alert");

		it("is said and kept when its state changes", async () => {
			const onValueChange = vi.fn();
			const props = { slots: SLOTS, value: "nine", onValueChange };
			const { rerender } = render(<SlotPicker {...props} />);
			expect(alert()).toBeEmptyDOMElement();
			rerender(
				<SlotPicker {...props} slots={SLOTS.map((slot) => (slot.id === "nine" ? { ...slot, state: "taken" } : slot))} />,
			);
			expect(alert()).toHaveTextContent("9:00 AM was just taken. Please choose another time.");
			expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription(/9:00 AM was just taken/);
			expect(radio("9:00 AM, Taken").closest("label")).toHaveAttribute("data-lost");
			// Checked and disabled, it would be the only tab stop of the group in WebKit.
			expect(radio("9:00 AM, Taken")).not.toBeChecked();
			expect(onValueChange).not.toHaveBeenCalled();
		});

		it("is said and kept when it is gone from the list, until another is chosen", async () => {
			const { rerender } = render(<SlotPicker slots={SLOTS} defaultValue="nine" />);
			rerender(<SlotPicker slots={SLOTS.slice(2)} defaultValue="nine" />);
			expect(alert()).toHaveTextContent("9:00 AM was just taken");
			expect(radio("9:00 AM, Taken")).toBeDisabled();
			await userEvent.click(radio("12:00 PM"));
			expect(alert()).toBeEmptyDOMElement();
			expect(screen.queryByRole("radio", { name: /9:00/ })).toBeNull();
		});

		it("is said on a day that has nothing left, when the day is known", () => {
			const { rerender } = render(<SlotPicker day={DAY} slots={SLOTS} value="nine" />);
			rerender(<SlotPicker day={DAY} slots={[]} value="nine" />);
			expect(alert()).toHaveTextContent("9:00 AM was just taken");
			expect(screen.getByText("No free times on this day")).toBeInTheDocument();
		});

		it("is not said when the person looks at another day", () => {
			const { rerender } = render(<SlotPicker day={DAY} slots={SLOTS} value="nine" />);
			rerender(<SlotPicker day={at(0, 0, 25)} slots={[]} value="nine" />);
			expect(alert()).toBeEmptyDOMElement();
			rerender(<SlotPicker day={at(0, 0, 25)} slots={[{ id: "x", start: at(9, 0, 25) }]} value="nine" />);
			expect(alert()).toBeEmptyDOMElement();
			expect(screen.getAllByRole("radio")).toHaveLength(1);
		});

		it("can be taken off a choice of several, and is not submitted", async () => {
			const onValueChange = vi.fn();
			const taken = SLOTS.map((slot): SlotPickerSlot => (slot.id === "nine" ? { ...slot, state: "taken" } : slot));
			const { container } = render(
				<form>
					<SlotPicker multiple name="slot" slots={taken} defaultValue={["nine", "noon"]} onValueChange={onValueChange} />
				</form>,
			);
			const form = container.querySelector("form");
			if (!form) throw new Error("no form");
			expect(new FormData(form).getAll("slot")).toEqual(["noon"]);
			await userEvent.click(box("9:00 AM, Taken"));
			expect(onValueChange).toHaveBeenLastCalledWith(["noon"]);
			expect(alert()).toBeEmptyDOMElement();
		});
	});

	it("keeps the focus when a lost time is unchecked", async () => {
		const slots = SLOTS.map((slot): SlotPickerSlot => (slot.id === "ten" ? { ...slot, state: "taken" } : slot));
		const { unmount } = render(<SlotPicker multiple slots={slots} defaultValue={["ten"]} />);
		box("10:00 AM, Taken").focus();
		await userEvent.keyboard(" ");
		expect(box("10:00 AM, Taken")).toBeDisabled();
		expect(box("12:00 PM")).toHaveFocus();
		unmount();
		render(<SlotPicker multiple slots={[{ id: "a", start: at(9), state: "taken" }]} defaultValue={["a"]} onNextFree={() => {}} />);
		box("9:00 AM, Taken").focus();
		await userEvent.keyboard(" ");
		expect(screen.getByRole("button", { name: "Next free day" })).toHaveFocus();
	});

	it("offers the next free day when nothing is free, and moves focus to its times", async () => {
		const Example = () => {
			const [day, setDay] = React.useState(DAY);
			const slots: SlotPickerSlot[] =
				day.getDate() === 24 ? [{ id: "a", start: at(9), state: "taken" }] : [{ id: "b", start: at(9, 0, 26) }];
			return (
				<>
					<DateStrip aria-label="Day" now={at(8)} value={day} onValueChange={setDay} />
					<SlotPicker day={day} slots={slots} onNextFree={() => setDay(at(0, 0, 26))} />
				</>
			);
		};
		render(<Example />);
		expect(screen.queryByRole("radiogroup")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Next free day" }));
		expect(radio("9:00 AM")).toHaveFocus();
		expect(screen.getByRole("button", { pressed: true })).toHaveAccessibleName("Saturday, December 26, 2026");
	});

	it("has no button without a place to go", () => {
		render(<SlotPicker slots={[]} />);
		expect(screen.getByText("No free times on this day")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("says when it loads and what came, but stays quiet on a refresh", () => {
		const { rerender, container } = render(<SlotPicker loading slots={[]} />);
		expect(container.firstChild).toHaveAttribute("aria-busy", "true");
		expect(screen.getByRole("status")).toHaveTextContent("Loading times");
		expect(screen.queryByText("No free times on this day")).toBeNull();
		rerender(<SlotPicker slots={SLOTS} />);
		expect(screen.getByRole("status")).toHaveTextContent("4 free times");
		rerender(<SlotPicker slots={SLOTS.slice(1)} />);
		expect(screen.getByRole("status")).toHaveTextContent("4 free times");
	});

	it("submits, requires and resets like a native field", async () => {
		const { container } = render(
			<form>
				<SlotPicker name="slot" required slots={SLOTS} defaultValue="nine" />
			</form>,
		);
		const form = container.querySelector("form");
		if (!form) throw new Error("no form");
		await userEvent.click(radio("12:00 PM"));
		expect(new FormData(form).get("slot")).toBe("noon");
		expect(radio("12:00 PM")).toBeRequired();
		act(() => form.reset());
		expect(radio("9:00 AM")).toBeChecked();
		expect(new FormData(form).get("slot")).toBe("nine");
	});

	describe("required", () => {
		const taken = SLOTS.map((slot): SlotPickerSlot => ({ ...slot, state: "taken" }));
		const nineTaken = SLOTS.map((slot): SlotPickerSlot => (slot.id === "nine" ? { ...slot, state: "taken" } : slot));
		// Render the picker in a form.
		const inForm = (picker: React.ReactElement) => {
			const { container, rerender } = render(<form>{picker}</form>);
			const form = container.querySelector("form");
			if (!form) throw new Error("no form");
			return { form, update: (next: React.ReactElement) => rerender(<form>{next}</form>) };
		};

		it.each([
			["taken", nineTaken],
			["gone", SLOTS.filter((slot) => slot.id !== "nine")],
		])("is not met by a chosen time that is %s", async (_, slots) => {
			const { form, update } = inForm(<SlotPicker name="slot" required slots={SLOTS} defaultValue="nine" />);
			expect(form.checkValidity()).toBe(true);
			update(<SlotPicker name="slot" required slots={slots} defaultValue="nine" />);
			expect(form.checkValidity()).toBe(false);
			act(() => form.reset());
			expect(form.checkValidity()).toBe(false);
			expect(new FormData(form).has("slot")).toBe(false);
			await userEvent.click(radio("12:00 PM"));
			expect(form.checkValidity()).toBe(true);
			expect(new FormData(form).get("slot")).toBe("noon");
		});

		it.each([
			["loading", { loading: true, slots: SLOTS }],
			["empty", { slots: [] }],
			["all taken", { slots: taken }],
			["without a name", { slots: SLOTS, name: undefined }],
		])("stops the form when %s", (_, props) => {
			const { form, update } = inForm(<SlotPicker name="slot" required {...props} />);
			expect(form.checkValidity()).toBe(false);
			expect([...new FormData(form).keys()]).toEqual([]);
			update(<SlotPicker name="slot" required disabled {...props} />);
			expect(form.checkValidity()).toBe(true);
			update(<SlotPicker name="slot" {...props} />);
			expect(form.checkValidity()).toBe(true);
		});

		it("is met by a choice without a name", async () => {
			const { form } = inForm(<SlotPicker required slots={SLOTS} />);
			await userEvent.click(radio("9:00 AM"));
			expect(form.checkValidity()).toBe(true);
		});

		it("says what is missing and leads somewhere useful", () => {
			const send = (form: HTMLFormElement) => {
				act(() => {
					form.reportValidity();
					// jsdom reports without moving the focus, as a browser does.
					const field = form.querySelector<HTMLElement>("input[aria-hidden]");
					field?.focus();
				});
			};
			const { form, update } = inForm(<SlotPicker name="slot" required slots={[]} onNextFree={() => {}} />);
			send(form);
			expect(screen.getByText("Please choose a time.")).toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Next free day" })).toHaveFocus();
			update(<SlotPicker name="slot" required loading slots={[]} />);
			send(form);
			expect(form.querySelector("[aria-busy]")).toHaveFocus();
			update(<SlotPicker required slots={nineTaken} />);
			send(form);
			expect(radio("10:00 AM, 2 left")).toHaveFocus();
		});
	});

	it("stays out of the form without a name", () => {
		const { container } = render(
			<form>
				<SlotPicker slots={SLOTS} defaultValue="nine" />
			</form>,
		);
		const form = container.querySelector("form");
		if (!form) throw new Error("no form");
		expect([...new FormData(form).keys()]).toEqual([]);
	});

	describe("time zones", () => {
		const slot = (iso: string): SlotPickerSlot => ({ id: iso, start: new Date(iso) });

		it.each([
			["America/New_York", "Times are in Central European Standard Time."],
			["Pacific/Auckland", "Times are in Central European Standard Time."],
			["UTC", "Times are in Central European Standard Time."],
			// Another name, the same clock.
			["Europe/Paris", null],
		])("shows the times of the place to someone in %s", (zone, note) => {
			vi.stubEnv("TZ", zone);
			render(<SlotPicker timeZone="Europe/Madrid" slots={[slot("2026-12-24T08:00:00Z"), slot("2026-12-24T16:00:00Z")]} />);
			expect(screen.getByRole("group", { name: "Morning" })).toHaveTextContent("9:00 AM");
			expect(screen.getByRole("group", { name: "Evening" })).toHaveTextContent("5:00 PM");
			if (note) expect(screen.getByText(note)).toBeInTheDocument();
			else expect(screen.queryByText(/Times are in/)).toBeNull();
		});

		it("knows the day of the place, not the person's, for a taken time", () => {
			// 8:00 on the 25th in Auckland is still the 24th in New York.
			vi.stubEnv("TZ", "America/New_York");
			const early = slot("2026-12-24T19:00:00Z");
			const props = { timeZone: "Pacific/Auckland", value: early.id };
			const { rerender } = render(<SlotPicker {...props} day={new Date(2026, 11, 25)} slots={[early]} />);
			rerender(<SlotPicker {...props} day={new Date(2026, 11, 24)} slots={[]} />);
			expect(screen.getByRole("alert")).toBeEmptyDOMElement();
			rerender(<SlotPicker {...props} day={new Date(2026, 11, 25)} slots={[]} />);
			expect(screen.getByRole("alert")).toHaveTextContent("8:00 AM was just taken");
		});

		it("tells the two equal hours apart when the clock goes back", () => {
			vi.stubEnv("TZ", "America/New_York");
			render(
				<SlotPicker
					slots={[slot("2026-11-01T06:30:00Z"), slot("2026-11-01T05:30:00Z"), slot("2026-11-01T07:30:00Z")]}
				/>,
			);
			expect(screen.getAllByRole("radio").map((node) => node.getAttribute("aria-label"))).toEqual([
				"1:30 AM EDT",
				"1:30 AM EST",
				"2:30 AM",
			]);
		});

		it("shows the zone at both ends of a slot over a clock change", () => {
			vi.stubEnv("TZ", "America/New_York");
			const over = (start: string, end: string) => ({ ...slot(start), end: new Date(end) });
			render(
				<SlotPicker
					slots={[
						over("2026-11-01T05:30:00Z", "2026-11-01T06:15:00Z"),
						over("2026-11-01T07:00:00Z", "2026-11-01T07:30:00Z"),
					]}
				/>,
			);
			expect(screen.getAllByRole("radio").map((node) => node.getAttribute("aria-label"))).toEqual([
				"1:30 AM EDT – 1:15 AM EST",
				"2:00 AM – 2:30 AM",
			]);
		});

		it("skips the missing hour when the clock goes forward", () => {
			vi.stubEnv("TZ", "Pacific/Auckland");
			render(<SlotPicker slots={[slot("2026-09-26T13:30:00Z"), slot("2026-09-26T14:00:00Z")]} />);
			expect(screen.getAllByRole("radio").map((node) => node.getAttribute("aria-label"))).toEqual(["1:30 AM", "3:00 AM"]);
		});

		it.each([undefined, "Europe/Madrid"])("hydrates on a server in another zone, timeZone %s", async (timeZone) => {
			const element = <SlotPicker timeZone={timeZone} slots={[slot("2026-12-24T16:00:00Z")]} />;
			vi.stubEnv("TZ", "UTC");
			const host = document.createElement("div");
			host.innerHTML = renderToString(element);
			expect(host.querySelectorAll("input")).toHaveLength(timeZone ? 1 : 0);
			document.body.append(host);
			vi.stubEnv("TZ", "America/New_York");
			const onError = vi.spyOn(console, "error").mockImplementation(() => {});
			const onRecoverableError = vi.fn();
			const root = await act(async () => hydrateRoot(host, element, { onRecoverableError }));
			expect(onRecoverableError).not.toHaveBeenCalled();
			expect(onError).not.toHaveBeenCalled();
			expect(within(host).getByRole("radio", { name: timeZone ? "5:00 PM" : "11:00 AM" })).toBeInTheDocument();
			act(() => root.unmount());
			host.remove();
		});
	});
});
