"use client";

import * as React from "react";

/**
 * Whether what is on screen is also in storage.
 *
 * - `saved`: no change is waiting. Also true before the first change.
 * - `failing`: the storage refused the last write, for example because it is
 *   full. The value is only in memory, and is tried again.
 * - `unavailable`: the storage can't be reached at all, for example because the
 *   browser blocks it. Changes last until the page is closed.
 */
export type PersistentStateStatus = "saved" | "failing" | "unavailable";

/** The two methods the hook needs. `localStorage` and `sessionStorage` fit. */
export type PersistentStorage = Pick<Storage, "getItem" | "setItem">;

/** Options for {@link usePersistentState}. */
export interface UsePersistentStateOptions<T> {
	/**
	 * Turns what was stored into a value, or throws when it doesn't fit. Gets the
	 * result of `JSON.parse`. The `parse` method of a Zod schema fits.
	 */
	parse: (stored: unknown) => T;
	/**
	 * Returns the storage to use. A function, because the server has none. It
	 * must return the same object each time. Default: `localStorage`.
	 */
	storage?: () => PersistentStorage;
}

/** Sets the value, or derives it from the current one. */
export type SetPersistentState<T> = (next: T | ((current: T) => T)) => void;

/** Return value of {@link usePersistentState}: value, setter and status. */
export type UsePersistentStateReturn<T> = [
	value: T,
	setValue: SetPersistentState<T>,
	status: PersistentStateStatus,
];

interface Snapshot {
	/** The value as JSON text, or null when nothing is stored. */
	readonly text: string | null;
	readonly status: PersistentStateStatus;
}

/** How long to wait before a refused write is tried again. */
const RETRY_MS = 5000;

/** Copies kept per key. The last one is replaced once all are taken. */
const MAX_ASIDE = 5;

/** What the server renders, and the browser while it hydrates. */
const SERVER_SNAPSHOT: Snapshot = { text: null, status: "saved" };

/**
 * The default storage. Reading the property throws when the browser blocks it.
 * @returns The browser's `localStorage`
 */
const browserStorage = (): PersistentStorage => window.localStorage;

/**
 * Copy text that is about to be overwritten to a key of its own.
 * @param storage - Where to keep it
 * @param key - The key it was found under
 * @param text - The text to keep
 * @throws {Error} When the storage refuses the copy
 */
function setAside(storage: PersistentStorage, key: string, text: string): void {
	for (let copy = 1; ; copy++) {
		const asideKey = copy === 1 ? `${key}.aside` : `${key}.aside-${copy}`;
		const taken = storage.getItem(asideKey);
		if (taken === text) return;
		if (taken === null || copy === MAX_ASIDE) {
			storage.setItem(asideKey, text);
			return;
		}
	}
}

/**
 * The stores of each key, per storage. Mostly one. There are more when a
 * component made its change before its storage could be reached.
 */
const stores = new WeakMap<PersistentStorage, Map<string, Set<PersistentStore>>>();

/**
 * Find the stores that use one key of one storage.
 * @param storage - The storage
 * @param key - The key
 * @returns The set they are kept in
 */
function storesOf(storage: PersistentStorage, key: string): Set<PersistentStore> {
	const keys = stores.get(storage) ?? new Map<string, Set<PersistentStore>>();
	stores.set(storage, keys);
	const found = keys.get(key) ?? new Set<PersistentStore>();
	keys.set(key, found);
	return found;
}

/**
 * One key of one storage, shared by every component of the page that uses it.
 * It holds text and not values, so each component can check it with its own `parse`.
 */
class PersistentStore {
	private snapshot: Snapshot = SERVER_SNAPSHOT;
	private readonly listeners = new Set<() => void>();
	/** The text in storage that the current value is based on. */
	private seen: string | null = null;
	/** Stored text that `parse` refused, to keep before it is overwritten. */
	private broken: string | null = null;
	/** Whether a change is waiting to be written. */
	private pending = false;
	private timer: ReturnType<typeof setTimeout> | undefined;
	/** The storage it belongs to, or null while it was never reached. */
	private storage: PersistentStorage | null = null;

	constructor(
		readonly key: string,
		private access: () => PersistentStorage,
	) {}

	/**
	 * Whether a change is only in memory.
	 * @returns True until the storage took it
	 */
	get waiting(): boolean {
		return this.pending;
	}

	/**
	 * Whether this store can go on with a storage: its own, or any while it has none.
	 * @param storage - The storage, or null when it can't be reached
	 * @returns True when the two fit
	 */
	fits(storage: PersistentStorage | null): boolean {
		return this.storage === null || this.storage === storage;
	}

	/**
	 * Use a newer function to get the storage, unless the storage is known already.
	 * @param access - Returns the storage, or throws
	 */
	renew(access: () => PersistentStorage): void {
		if (this.storage === null) this.access = access;
	}

	getSnapshot = (): Snapshot => this.snapshot;

	/**
	 * Whether a mounted component follows this store, so that it is up to date.
	 * @returns True while there are listeners
	 */
	get followed(): boolean {
		return this.listeners.size > 0;
	}

	subscribe = (listener: () => void): (() => void) => {
		if (!this.followed) {
			window.addEventListener("storage", this.handleStorage);
			// A page that comes back from the browser's cache missed the events.
			window.addEventListener("pageshow", this.catchUp);
		}
		this.listeners.add(listener);
		this.refresh();
		return () => {
			this.listeners.delete(listener);
			if (this.followed) return;
			window.removeEventListener("storage", this.handleStorage);
			window.removeEventListener("pageshow", this.catchUp);
		};
	};

	/**
	 * Get the storage, and join the other stores of the key.
	 * @returns The storage
	 */
	private reach(): PersistentStorage {
		const storage = this.access();
		storesOf(storage, this.key).add(this);
		this.storage = storage;
		return storage;
	}

	/** Read the storage again, unless a change of our own is waiting. */
	refresh = (): void => {
		if (this.pending) return;
		try {
			this.seen = this.reach().getItem(this.key);
			this.update(this.seen, "saved");
		} catch {
			this.update(this.snapshot.text, "unavailable");
		}
	};

	/**
	 * Take a new value and try to store it.
	 * @param text - The value as JSON text
	 * @param replacesBroken - Whether the stored text it replaces was refused by `parse`
	 */
	write(text: string, replacesBroken: boolean): void {
		if (!this.pending && text === this.snapshot.text) return;
		if (replacesBroken && !this.pending) this.broken = this.seen;
		this.pending = true;
		// The status is only told after the attempt, so no one sees "saved" too early.
		this.attempt(text);
	}

	/** Try again to store the waiting change, if there is one. */
	private flush = (): void => {
		if (this.pending && this.snapshot.text !== null) this.attempt(this.snapshot.text);
	};

	/**
	 * Write a change, and plan another try when the storage refuses.
	 * @param text - The value as JSON text
	 */
	private attempt(text: string): void {
		clearTimeout(this.timer);
		let status: PersistentStateStatus = "unavailable";
		try {
			const storage = this.reach();
			const stored = storage.getItem(this.key);
			status = "failing";
			if (stored !== text) {
				// Another tab wrote while our change was waiting, or the text is
				// broken. Ours replaces it, but not without keeping a copy.
				if (stored !== null && (stored !== this.seen || stored === this.broken)) {
					setAside(storage, this.key, stored);
				}
				storage.setItem(this.key, text);
			}
			this.seen = text;
			this.broken = null;
			this.pending = false;
			status = "saved";
			window.removeEventListener("pagehide", this.flush);
		} catch {
			this.timer = setTimeout(this.flush, RETRY_MS);
			// Not tied to a component: the change outlives the one that made it.
			window.addEventListener("pagehide", this.flush);
		}
		this.update(text, status);
		if (this.pending || !this.storage) return;
		// The browser tells other tabs about a write, but not this one.
		for (const store of storesOf(this.storage, this.key)) {
			if (store !== this) store.catchUp();
		}
	}

	private catchUp = (): void => {
		if (this.pending) this.flush();
		else this.refresh();
	};

	private handleStorage = (event: StorageEvent): void => {
		// The key is null when the other tab cleared the whole storage.
		if (event.key === null || event.key === this.key) this.catchUp();
	};

	/**
	 * Tell the components, if something changed.
	 * @param text - The value as JSON text
	 * @param status - Whether it is stored
	 */
	private update(text: string | null, status: PersistentStateStatus): void {
		if (text === this.snapshot.text && status === this.snapshot.status) return;
		this.snapshot = { text, status };
		for (const listener of [...this.listeners]) listener();
	}
}

/** Stores whose storage could not be reached, by the function that should return it. */
const unreachable = new WeakMap<() => PersistentStorage, Map<string, PersistentStore>>();

/**
 * Find the store of a key, or make it.
 * @param key - The storage key
 * @param access - Returns the storage, or throws
 * @param previous - The store the component used until now
 * @returns The store shared by this page. On the server, one that nobody shares
 */
function getStore(
	key: string,
	access: () => PersistentStorage,
	previous: PersistentStore | null,
): PersistentStore {
	// Module state on a server would outlive the request.
	if (typeof window === "undefined") return new PersistentStore(key, access);

	let storage: PersistentStorage | null = null;
	let shared: PersistentStore | undefined;
	try {
		const reached = access();
		[shared] = storesOf(reached, key);
		storage = reached;
	} catch {
		// Blocked, or there is none.
	}

	// A function written inline is a new one at each render, so only the
	// component itself knows which store holds its change.
	const own = previous?.key === key ? previous : null;
	const keepOwn = own !== null && (storage ? own.waiting && own.fits(storage) : own.waiting || own.fits(null));
	const sameAccess = unreachable.get(access)?.get(key);
	const store =
		(keepOwn ? own : shared) ??
		(sameAccess?.fits(storage) ? sameAccess : undefined) ??
		new PersistentStore(key, access);
	store.renew(access);

	if (!storage) {
		const keys = unreachable.get(access) ?? new Map<string, PersistentStore>();
		unreachable.set(access, keys.set(key, store));
	}
	// Nobody told it about changes while no component was mounted.
	if (!store.followed) store.refresh();
	return store;
}

/**
 * Whether the setter got a function. A function can't be a stored value.
 * @param next - What the setter was called with
 * @returns True for an updater
 */
function isUpdater<T>(next: T | ((current: T) => T)): next is (current: T) => T {
	return typeof next === "function";
}

/** The arguments that belong to one key. They stay as they were when the key was first used. */
interface Source<T> {
	key: string;
	initial: T;
	parse: (stored: unknown) => T;
}

/**
 * Turn stored text into a value.
 * @param text - JSON text, or null when nothing is stored
 * @param source - How to check it, and what to use instead
 * @returns The value, and whether the text had to be ignored
 */
function readValue<T>(text: string | null, source: Source<T>): { value: T; broken: boolean } {
	if (text === null) return { value: source.initial, broken: false };
	try {
		return { value: source.parse(JSON.parse(text)), broken: false };
	} catch {
		return { value: source.initial, broken: true };
	}
}

/**
 * State that survives a reload, and says when it won't.
 *
 * Every change is written at once. A write that is refused keeps the value in
 * memory and is tried again every five seconds, at the next change and when the
 * page is left. The status says `saved` only once the storage took it.
 *
 * Stored text that `parse` refuses is ignored in favor of `initial`. It is
 * copied to `<key>.aside` before a change overwrites it. The same happens to a
 * value another tab stored while a change of this tab was still waiting.
 *
 * Components share a key when they use the same storage. While the storage
 * can't be reached, only those with the same `storage` function do.
 *
 * `initial` and `parse` are read when the key is first used, like the argument
 * of `useState`. The setter throws when a value is not JSON or `parse` refuses it.
 * @param key - The storage key
 * @param initial - The value while nothing is stored, on the server and during hydration
 * @param options - How to check stored data, and where it is stored
 * @param options.parse - Returns the value for what was read, or throws
 * @param options.storage - Returns the storage. Default: `localStorage`
 * @returns The value, its setter and the status
 * @example
 * const [size, setSize, status] = usePersistentState("text-size", 16, {
 *   parse: (stored) => {
 *     if (typeof stored !== "number") throw new TypeError("not a number");
 *     return stored;
 *   },
 * });
 */
export function usePersistentState<T>(
	key: string,
	initial: T,
	{ parse, storage = browserStorage }: UsePersistentStateOptions<T>,
): UsePersistentStateReturn<T> {
	const [held, setHeld] = React.useState<Source<T>>({ key, initial, parse });
	let source = held;
	if (held.key !== key) {
		source = { key, initial, parse };
		setHeld(source);
	}

	const committed = React.useRef<PersistentStore | null>(null);
	const store = React.useMemo(() => getStore(key, storage, committed.current), [key, storage]);
	React.useEffect(() => {
		committed.current = store;
	}, [store]);
	const { text, status } = React.useSyncExternalStore(
		store.subscribe,
		store.getSnapshot,
		() => SERVER_SNAPSHOT,
	);
	const { value } = React.useMemo(() => readValue(text, source), [text, source]);

	const setValue = React.useCallback<SetPersistentState<T>>(
		(next) => {
			store.refresh();
			const current = readValue(store.getSnapshot().text, source);
			const changed = isUpdater(next) ? next(current.value) : next;
			const changedText: string | undefined = JSON.stringify(changed);
			if (changedText === undefined) {
				throw new TypeError(`usePersistentState("${source.key}"): the value can't be stored as JSON.`);
			}
			// What would be refused after a reload must not be stored now.
			source.parse(JSON.parse(changedText));
			store.write(changedText, current.broken);
		},
		[store, source],
	);

	return [value, setValue, status];
}
