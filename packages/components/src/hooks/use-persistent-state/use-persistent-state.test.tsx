import { act, render, renderHook, screen } from "@testing-library/react";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type PersistentStorage, usePersistentState } from "./use-persistent-state.js";

/**
 * Accept text only.
 * @param stored - What was read
 * @returns The text
 */
function parseText(stored: unknown): string {
	if (typeof stored !== "string") throw new TypeError("not text");
	return stored;
}

/** A storage that can be made to refuse writes, or everything. */
class FakeStorage implements PersistentStorage {
	readonly items = new Map<string, string>();
	full = false;
	blocked = false;
	writes = 0;

	/**
	 * Read an item.
	 * @param key - Its key
	 * @returns The text, or null
	 */
	getItem(key: string): string | null {
		if (this.blocked) throw new Error("blocked");
		return this.items.get(key) ?? null;
	}

	/**
	 * Write an item.
	 * @param key - Its key
	 * @param value - The text
	 */
	setItem(key: string, value: string): void {
		if (this.blocked) throw new Error("blocked");
		this.writes++;
		if (this.full) throw new Error("full");
		this.items.set(key, value);
	}
}

let fake = new FakeStorage();
const storage = () => fake;

beforeEach(() => {
	fake = new FakeStorage();
	window.localStorage.clear();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

const useText = (key = "k", initial = "start") => usePersistentState(key, initial, { parse: parseText, storage });

/**
 * Change an item the way another tab does.
 * @param key - The key, or null for a cleared storage
 * @param value - The new text
 */
function otherTab(key: string | null, value: string | null) {
	if (key === null) fake.items.clear();
	else if (value === null) fake.items.delete(key);
	else fake.items.set(key, value);
	act(() => {
		window.dispatchEvent(new StorageEvent("storage", { key, newValue: value }));
	});
}

describe("reading and writing", () => {
	it("starts with the initial value and writes nothing by itself", () => {
		const { result } = renderHook(() => useText());
		expect(result.current[0]).toBe("start");
		expect(result.current[2]).toBe("saved");
		expect(fake.writes).toBe(0);
	});

	it("uses localStorage by default, and finds the value again", () => {
		const first = renderHook(() => usePersistentState("default", "start", { parse: parseText }));
		act(() => first.result.current[1]("kept"));
		expect(window.localStorage.getItem("default")).toBe('"kept"');
		first.unmount();
		const second = renderHook(() => usePersistentState("default", "start", { parse: parseText }));
		expect(second.result.current[0]).toBe("kept");
	});

	it("derives from the current value, also twice in a row", () => {
		const { result } = renderHook(() => useText());
		act(() => {
			result.current[1]((current) => `${current}!`);
			result.current[1]((current) => `${current}!`);
		});
		expect(result.current[0]).toBe("start!!");
	});

	it("shares a key between components", () => {
		const a = renderHook(() => useText());
		const b = renderHook(() => useText());
		act(() => a.result.current[1]("both"));
		expect(b.result.current[0]).toBe("both");
	});

	it("keeps the value and the setter stable between renders", () => {
		fake.items.set("k", '{"a":1}');
		const { result, rerender } = renderHook(() =>
			usePersistentState<unknown>("k", null, { parse: (stored) => stored, storage: () => fake }),
		);
		const [value, setValue] = result.current;
		rerender();
		expect(result.current[0]).toBe(value);
		expect(result.current[1]).toBe(setValue);
	});

	it("follows a changed key, with its own initial value", () => {
		fake.items.set("two", '"second"');
		const { result, rerender } = renderHook(({ id }) => useText(id, `new ${id}`), { initialProps: { id: "one" } });
		act(() => result.current[1]("first"));
		rerender({ id: "two" });
		expect(result.current[0]).toBe("second");
		rerender({ id: "three" });
		expect(result.current[0]).toBe("new three");
		expect(fake.items.get("one")).toBe('"first"');
	});

	it("throws for a value that could not be read back, and keeps the old one", () => {
		const { result } = renderHook(() =>
			usePersistentState<unknown>("k", "start", { parse: parseText, storage }),
		);
		expect(() => result.current[1](undefined)).toThrow(TypeError);
		expect(() => result.current[1](5)).toThrow("not text");
		expect(result.current[0]).toBe("start");
		expect(fake.writes).toBe(0);
	});
});

describe("when writing fails", () => {
	it("keeps the value, says so, and never says saved on the way", () => {
		const statuses: string[] = [];
		const { result } = renderHook(() => {
			const state = useText();
			if (state[0] === "mine") statuses.push(state[2]);
			return state;
		});
		fake.full = true;
		act(() => result.current[1]("mine"));
		expect(result.current[0]).toBe("mine");
		expect(new Set(statuses)).toEqual(new Set(["failing"]));
	});

	it("tries again on a clock until it works, then stops", () => {
		vi.useFakeTimers();
		const { result } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("mine"));
		act(() => vi.advanceTimersByTime(10_000));
		expect(fake.writes).toBe(3);
		expect(result.current[2]).toBe("failing");
		fake.full = false;
		act(() => vi.advanceTimersByTime(5000));
		expect(result.current[2]).toBe("saved");
		expect(fake.items.get("k")).toBe('"mine"');
		expect(vi.getTimerCount()).toBe(0);
	});

	it("tries again at the next change, also when the value stays the same", () => {
		const { result } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("mine"));
		fake.full = false;
		act(() => result.current[1]((current) => current));
		expect(result.current[2]).toBe("saved");
		expect(fake.items.get("k")).toBe('"mine"');
	});

	it("keeps a waiting change when the component goes away", () => {
		const first = renderHook(() => useText());
		fake.full = true;
		act(() => first.result.current[1]("mine"));
		first.unmount();
		const second = renderHook(() => useText());
		expect(second.result.current[0]).toBe("mine");
		expect(second.result.current[2]).toBe("failing");
	});

	it("tries once more when the page is left", () => {
		const { result } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("mine"));
		fake.full = false;
		act(() => {
			window.dispatchEvent(new Event("pagehide"));
		});
		expect(fake.items.get("k")).toBe('"mine"');
	});

	it("tries when the page is left, also after the component went away, and then stops listening", () => {
		vi.useFakeTimers();
		const { result, unmount } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("mine"));
		unmount();
		const leave = () => window.dispatchEvent(new Event("pagehide"));
		leave();
		expect(fake.items.has("k")).toBe(false);
		fake.full = false;
		const removed = vi.spyOn(window, "removeEventListener");
		leave();
		expect(fake.items.get("k")).toBe('"mine"');
		expect(removed).toHaveBeenCalledWith("pagehide", expect.any(Function));
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe("when the storage can't be reached", () => {
	it("says unavailable at once, works in memory, and saves when it returns", () => {
		vi.useFakeTimers();
		fake.blocked = true;
		const { result } = renderHook(() => useText());
		expect(result.current[2]).toBe("unavailable");
		act(() => result.current[1]("mine"));
		expect(result.current[0]).toBe("mine");
		expect(result.current[2]).toBe("unavailable");
		fake.blocked = false;
		act(() => vi.advanceTimersByTime(5000));
		expect(result.current[2]).toBe("saved");
	});

	it("keeps the change when the browser denies it, also after that is over", () => {
		const denied = (): PersistentStorage => {
			throw new DOMException("denied", "SecurityError");
		};
		let access = denied;
		const useAny = () => usePersistentState("denied", "start", { parse: parseText, storage: () => access() });
		const { result, rerender } = renderHook(useAny);
		expect(result.current[2]).toBe("unavailable");
		act(() => result.current[1]("mine"));
		access = storage;
		rerender();
		expect(result.current[0]).toBe("mine");
		act(() => result.current[1]("mine too"));
		expect(result.current[2]).toBe("saved");
		expect(fake.items.get("denied")).toBe('"mine too"');
	});
});

describe("storages that can't be reached, on one key", () => {
	const deny = (): PersistentStorage => {
		throw new DOMException("denied", "SecurityError");
	};
	const use = (key: string, access?: () => PersistentStorage) =>
		usePersistentState(key, "start", { parse: parseText, storage: access });

	it("keeps a denied storage apart from one that works", () => {
		const a = renderHook(() => use("apart", deny));
		act(() => a.result.current[1]("denied value"));
		const b = renderHook(() => use("apart"));
		expect(b.result.current[0]).toBe("start");
		act(() => b.result.current[1]("kept"));
		expect(b.result.current[2]).toBe("saved");
		expect(window.localStorage.getItem("apart")).toBe('"kept"');
		expect(a.result.current[0]).toBe("denied value");
		expect(a.result.current[2]).toBe("unavailable");
	});

	it("keeps two denied storages apart", () => {
		const a = renderHook(() => use("two-denied", deny));
		const b = renderHook(() => use("two-denied", () => deny()));
		act(() => a.result.current[1]("a"));
		expect(b.result.current[0]).toBe("start");
		act(() => b.result.current[1]("b"));
		expect(a.result.current[0]).toBe("a");
	});

	it("still shares the default storage while it is denied, and once it returns", () => {
		vi.useFakeTimers();
		const denied = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
			throw new DOMException("denied", "SecurityError");
		});
		const a = renderHook(() => use("shared"));
		const b = renderHook(() => use("shared"));
		act(() => a.result.current[1]("both"));
		expect(b.result.current[0]).toBe("both");
		denied.mockRestore();
		act(() => vi.advanceTimersByTime(5000));
		expect(b.result.current[2]).toBe("saved");
		const c = renderHook(() => use("shared"));
		act(() => c.result.current[1]("all"));
		expect(a.result.current[0]).toBe("all");
	});

	it("keeps the waiting change of an inline function, and uses the newest one", () => {
		const { result, rerender } = renderHook(({ access }) => use("inline", () => access()), {
			initialProps: { access: deny },
		});
		act(() => result.current[1]("mine"));
		rerender({ access: deny });
		expect(result.current[0]).toBe("mine");
		rerender({ access: storage });
		expect(result.current[0]).toBe("mine");
		act(() => result.current[1]((current) => current));
		expect(result.current[2]).toBe("saved");
		expect(fake.items.get("inline")).toBe('"mine"');
	});

	it("joins the others when its storage returns, and keeps a copy of their value", () => {
		vi.useFakeTimers();
		const a = renderHook(({ access }) => use("join", () => access()), { initialProps: { access: deny } });
		const b = renderHook(() => use("join", storage));
		act(() => a.result.current[1]("a"));
		act(() => b.result.current[1]("b"));
		a.rerender({ access: storage });
		expect(a.result.current[0]).toBe("a");
		act(() => vi.advanceTimersByTime(5000));
		expect(a.result.current.slice(0, 3)).toEqual(["a", expect.any(Function), "saved"]);
		expect(b.result.current[0]).toBe("a");
		expect(fake.items.get("join.aside")).toBe('"b"');
		act(() => b.result.current[1]("b again"));
		expect(a.result.current[0]).toBe("b again");
	});
});

describe("broken data", () => {
	it.each(["{not json", "42"])("ignores %s, and keeps a copy before it is overwritten", (text) => {
		fake.items.set("k", text);
		const { result } = renderHook(() => useText());
		expect(result.current[0]).toBe("start");
		expect(fake.items.get("k")).toBe(text);
		act(() => result.current[1]("new"));
		expect(fake.items.get("k")).toBe('"new"');
		expect(fake.items.get("k.aside")).toBe(text);
	});

	it("does not replace an earlier copy", () => {
		fake.items.set("k", "42");
		fake.items.set("k.aside", "41");
		const { result } = renderHook(() => useText());
		act(() => result.current[1]("new"));
		expect(fake.items.get("k.aside")).toBe("41");
		expect(fake.items.get("k.aside-2")).toBe("42");
	});

	it("does not overwrite it while no copy can be kept", () => {
		fake.items.set("k", "42");
		const { result } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("new"));
		expect(result.current[2]).toBe("failing");
		expect(fake.items.get("k")).toBe("42");
		fake.full = false;
		act(() => result.current[1]("newer"));
		expect(fake.items.get("k.aside")).toBe("42");
		expect(fake.items.get("k")).toBe('"newer"');
	});
});

describe("other tabs", () => {
	it("takes over a change, a removal and a cleared storage", () => {
		const { result } = renderHook(() => useText());
		otherTab("k", '"theirs"');
		expect(result.current[0]).toBe("theirs");
		otherTab("other", '"x"');
		expect(result.current[0]).toBe("theirs");
		otherTab("k", null);
		expect(result.current[0]).toBe("start");
		otherTab("k", '"again"');
		otherTab(null, null);
		expect(result.current[0]).toBe("start");
	});

	it("builds on their value when the event has not arrived yet", () => {
		const { result } = renderHook(() => useText());
		fake.items.set("k", '"theirs"');
		act(() => result.current[1]((current) => `${current} + mine`));
		expect(result.current[0]).toBe("theirs + mine");
		expect(fake.items.has("k.aside")).toBe(false);
	});

	it("keeps a waiting change, and a copy of theirs when it is saved", () => {
		const { result } = renderHook(() => useText());
		fake.full = true;
		act(() => result.current[1]("mine"));
		otherTab("k", '"theirs"');
		expect(result.current[0]).toBe("mine");
		expect(result.current[2]).toBe("failing");
		fake.full = false;
		act(() => result.current[1]((current) => current));
		expect(fake.items.get("k")).toBe('"mine"');
		expect(fake.items.get("k.aside")).toBe('"theirs"');
	});

	it("reads again when the page comes back from the browser's cache", () => {
		const { result } = renderHook(() => useText());
		fake.items.set("k", '"theirs"');
		act(() => {
			window.dispatchEvent(new Event("pageshow"));
		});
		expect(result.current[0]).toBe("theirs");
	});
});

describe("server rendering", () => {
	/**
	 * Show the value and the status.
	 * @returns The text
	 */
	function Show() {
		const [value, , status] = useText();
		return <p>{`${value} ${status}`}</p>;
	}

	it("hydrates with the initial value, then shows the stored one", async () => {
		const errors = vi.spyOn(console, "error").mockImplementation(() => {});
		fake.items.set("k", '"stored"');
		const container = document.createElement("div");
		document.body.append(container);
		container.innerHTML = renderToString(<Show />);
		expect(container).toHaveTextContent("start saved");
		const recovered = vi.fn();
		const root = await act(async () => hydrateRoot(container, <Show />, { onRecoverableError: recovered }));
		expect(container).toHaveTextContent("stored saved");
		expect(recovered).not.toHaveBeenCalled();
		expect(errors).not.toHaveBeenCalled();
		act(() => root.unmount());
		container.remove();
	});

	it("works in strict mode", () => {
		fake.items.set("k", '"stored"');
		render(
			<React.StrictMode>
				<Show />
			</React.StrictMode>,
		);
		expect(screen.getByText("stored saved")).toBeInTheDocument();
		otherTab("k", '"theirs"');
		expect(screen.getByText("theirs saved")).toBeInTheDocument();
	});
});
