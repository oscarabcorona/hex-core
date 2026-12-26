import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Toaster, toast } from "../../components/sonner/sonner.js";
import { type UseUndoOptions, useUndo } from "./use-undo.js";

/**
 * A map of values with a recorded way to set them.
 * @returns The hook's result, with `values` and `set`
 */
function setup(options?: UseUndoOptions<string>) {
	const values: Record<string, number> = { a: 0, b: 0 };
	const { result } = renderHook(() => useUndo<string>(options));
	const set = (key: string, next: number, keys: string[] = [key]) => {
		const previous = values[key] ?? 0;
		let id = 0;
		act(() => {
			id = result.current.run({
				label: `Set ${key}`,
				keys,
				data: key,
				redo: () => {
					values[key] = next;
				},
				undo: () => {
					values[key] = previous;
				},
			});
		});
		return id;
	};
	// `act` itself gives back a promise.
	const call = <T,>(action: () => T): T => {
		const results: T[] = [];
		act(() => {
			results.push(action());
		});
		const [first] = results;
		if (first === undefined) throw new Error("no result");
		return first;
	};
	return { result, values, set, call };
}

describe("useUndo", () => {
	it("takes back only its own step, also when it is not the newest", () => {
		const { result, values, set, call } = setup();
		const first = set("a", 1);
		set("b", 2);
		expect(call(() => result.current.undo(first))).toMatchObject({ ok: true, step: { id: first, state: "undone" } });
		expect(values).toEqual({ a: 0, b: 2 });
	});

	it("refuses a step whose thing was changed again, until the newer change is undone", () => {
		const { result, values, set, call } = setup();
		const first = set("a", 1);
		const second = set("a", 2);
		expect(call(() => result.current.undo(first))).toMatchObject({
			ok: false,
			reason: "changed",
			message: "This was changed again since.",
			step: { id: first },
		});
		expect(values.a).toBe(2);
		call(() => result.current.undo(second));
		expect(call(() => result.current.undo(first)).ok).toBe(true);
		expect(values.a).toBe(0);
	});

	it("does not undo twice on a double press, even before a render", () => {
		const { result } = renderHook(() => useUndo());
		const undo = vi.fn();
		act(() => {
			const id = result.current.run({ label: "x", keys: ["x"], redo: () => {}, undo });
			expect(result.current.undo(id).ok).toBe(true);
			expect(result.current.undo(id)).toMatchObject({ ok: false, reason: "repeated" });
		});
		expect(undo).toHaveBeenCalledTimes(1);
	});

	it("refuses with the caller's reason, from the newest render", () => {
		let reason: string | null = "Two files are in it";
		const check = vi.fn(() => reason);
		const { result, values, set, call } = setup({ check });
		const id = set("a", 1);
		expect(call(() => result.current.undo(id))).toMatchObject({
			ok: false,
			reason: "blocked",
			message: "Two files are in it",
		});
		expect(check).toHaveBeenCalledWith(expect.objectContaining({ id, data: "a" }), "undo");
		expect(values.a).toBe(1);
		reason = null;
		expect(call(() => result.current.undo(id)).ok).toBe(true);
	});

	it("undoes and redoes in order without an id", () => {
		const { result, values, set, call } = setup();
		expect(result.current.canUndo).toBe(false);
		set("a", 1);
		set("a", 2);
		set("b", 5);
		call(() => result.current.undo());
		call(() => result.current.undo());
		expect(values).toEqual({ a: 1, b: 0 });
		call(() => result.current.undo());
		expect(values).toEqual({ a: 0, b: 0 });
		expect(result.current.canUndo).toBe(false);
		expect(call(() => result.current.undo())).toMatchObject({ ok: false, reason: "empty" });
		for (const expected of [{ a: 1, b: 0 }, { a: 2, b: 0 }, { a: 2, b: 5 }]) {
			call(() => result.current.redo());
			expect(values).toEqual(expected);
		}
		expect(result.current.canRedo).toBe(false);
	});

	it("refuses a redo out of order, and one overtaken by a newer change", () => {
		const { result, set, call } = setup();
		const first = set("a", 1);
		const second = set("a", 2);
		const other = set("b", 1);
		call(() => result.current.undo(other));
		call(() => result.current.undo(second));
		call(() => result.current.undo(first));
		expect(call(() => result.current.redo(second))).toMatchObject({ ok: false, reason: "changed" });
		set("a", 9);
		expect(call(() => result.current.redo(first))).toMatchObject({ ok: false, reason: "gone" });
		expect(call(() => result.current.redo(other)).ok).toBe(true);
	});

	it("keeps no more than the limit", () => {
		const { result, set, call } = setup({ limit: 2 });
		const first = set("a", 1);
		set("b", 1);
		set("a", 2);
		expect(result.current.steps).toHaveLength(2);
		expect(call(() => result.current.undo(first))).toMatchObject({ ok: false, reason: "gone" });
	});

	it("forgets everything on clear, also for a button that is still on screen", () => {
		const { result, values, set, call } = setup({ messages: { gone: "Weg" } });
		const id = set("a", 1);
		act(() => result.current.clear());
		expect(result.current.steps).toEqual([]);
		const next = set("a", 7);
		expect(next).not.toBe(id);
		expect(call(() => result.current.undo(id))).toMatchObject({ ok: false, reason: "gone", message: "Weg" });
		expect(values.a).toBe(7);
	});

	it("never undoes what changed outside the record, nor what lies under it", () => {
		const { result, values, set, call } = setup();
		const other = set("b", 3);
		const under = set("a", 1, ["a", "c"]);
		const touched = set("d", 1, ["c", "d"]);
		act(() => result.current.touch(["d"]));
		expect(call(() => result.current.undo(touched))).toMatchObject({ ok: false, reason: "changed" });
		expect(call(() => result.current.undo(under))).toMatchObject({ ok: false, reason: "changed" });
		// Without an id, those are passed over.
		expect(call(() => result.current.undo())).toMatchObject({ ok: true, step: { id: other } });
		expect(values).toMatchObject({ a: 1, b: 0, d: 1 });
		expect(result.current.canUndo).toBe(false);
	});

	it("leaves the step as it was when the undo throws", () => {
		const { result } = renderHook(() => useUndo());
		let broken = true;
		act(() => {
			const id = result.current.record({
				label: "x",
				keys: ["x"],
				redo: () => {},
				undo: () => {
					if (broken) throw new Error("no");
				},
			});
			expect(() => result.current.undo(id)).toThrow("no");
			broken = false;
			expect(result.current.undo(id).ok).toBe(true);
		});
	});

	it("takes a key that is named twice as one", () => {
		const { result, values, set, call } = setup();
		const first = set("a", 1);
		const second = set("a", 2, ["a", "a"]);
		expect(call(() => result.current.undo(second)).ok).toBe(true);
		expect(call(() => result.current.undo(first)).ok).toBe(true);
		expect(values.a).toBe(0);
	});

	it.each(["undo", "redo"] as const)("stays empty when %s clears the record", (direction) => {
		const { result } = renderHook(() => useUndo());
		let clears = false;
		const replace = () => {
			if (clears) result.current.clear();
		};
		act(() => {
			const id = result.current.run({ label: "x", keys: ["x"], redo: replace, undo: replace });
			if (direction === "redo") result.current.undo(id);
			clears = true;
			expect(result.current[direction](id).ok).toBe(true);
			expect(result.current[direction](id)).toMatchObject({ ok: false, reason: "gone" });
		});
		expect(result.current.steps).toEqual([]);
	});

	it("keeps what touch says inside an undo", () => {
		const { result } = renderHook(() => useUndo());
		const nothing = () => {};
		act(() => {
			const older = result.current.run({ label: "older", keys: ["x"], redo: nothing, undo: nothing });
			const newer = result.current.run({
				label: "newer",
				keys: ["x"],
				redo: nothing,
				undo: () => result.current.touch(["x"]),
			});
			expect(result.current.undo(newer).ok).toBe(true);
			// Something else changed x during the undo, so neither step fits it any more.
			expect(result.current.undo(older)).toMatchObject({ ok: false, reason: "changed" });
			expect(result.current.redo(newer)).toMatchObject({ ok: false, reason: "gone" });
		});
	});

	it("keeps the same functions between renders", () => {
		const { result, set } = setup();
		const { undo, run } = result.current;
		set("a", 1);
		expect(result.current.undo).toBe(undo);
		expect(result.current.run).toBe(run);
	});

	it("works with the Undo button of a toast", async () => {
		/**
		 * A list with an Undo toast for each removal.
		 * @returns The list
		 */
		function List() {
			const [items, setItems] = React.useState(["One", "Two"]);
			const history = useUndo();
			const remove = (item: string) => {
				const index = items.indexOf(item);
				const id = history.run({
					label: `Remove ${item}`,
					keys: [item],
					redo: () => setItems((now) => now.filter((other) => other !== item)),
					undo: () => setItems((now) => [...now.slice(0, index), item, ...now.slice(index)]),
				});
				toast(`${item} removed`, { action: { label: `Undo ${item}`, onClick: () => history.undo(id) } });
			};
			return (
				<>
					<Toaster expand />
					<ul>
						{items.map((item) => (
							<li key={item}>
								<button type="button" onClick={() => remove(item)}>
									Remove {item}
								</button>
							</li>
						))}
					</ul>
				</>
			);
		}
		const user = userEvent.setup();
		render(<List />);
		await user.click(screen.getByRole("button", { name: "Remove One" }));
		await user.click(screen.getByRole("button", { name: "Remove Two" }));
		await user.dblClick(await screen.findByRole("button", { name: "Undo One" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Remove One" })).toBeInTheDocument());
		expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
	});
});
