"use client";

import * as React from "react";

/** Which way a step is taken. */
export type UndoDirection = "undo" | "redo";

/** A change that {@link useUndo} can take back. `Data` is anything the caller wants to keep with it. */
export interface UndoChange<Data = undefined> {
	/** What was done, in words that can be shown: "Rename the file". */
	label: string;
	/**
	 * Names of everything the change touches, such as `"file:12:name"`. Two
	 * changes with a name in common are in each other's way: the older one
	 * cannot be undone while the newer one stands.
	 */
	keys: readonly string[];
	/** Take back this change only. Do not put back a copy of everything. */
	undo: () => void;
	/** Make the change, for the first time and again after an undo. */
	redo: () => void;
	/** Kept with the step, for `check` and for lists. */
	data?: Data;
}

/** A recorded change. */
export interface UndoStep<Data = undefined> {
	readonly id: number;
	readonly label: string;
	readonly keys: readonly string[];
	readonly data: Data | undefined;
	/**
	 * - `done`: the change stands.
	 * - `undone`: it was taken back, and can be redone.
	 * - `overtaken`: something outside the record changed the same thing, so it
	 *   can never be undone.
	 */
	readonly state: "done" | "undone" | "overtaken";
}

/**
 * Why a step was refused.
 * - `changed`: what it changed was changed again since.
 * - `blocked`: the caller's `check` says that something hangs on it.
 * - `repeated`: it was already undone, or already redone.
 * - `gone`: it is not kept any more, because of the limit, `clear` or a newer change.
 * - `empty`: there is nothing to undo or redo.
 */
export type UndoRefusal = "changed" | "blocked" | "repeated" | "gone" | "empty";

/** What came of an undo or a redo. `message` can be shown as it is. */
export type UndoResult<Data = undefined> =
	| { ok: true; step: UndoStep<Data> }
	| { ok: false; reason: UndoRefusal; message: string; step?: UndoStep<Data> };

/** Options for {@link useUndo}. */
export interface UseUndoOptions<Data = undefined> {
	/** How many steps to keep. The oldest go first. Default `50`. */
	limit?: number;
	/**
	 * Called before a step is taken. Return a reason, in words that can be
	 * shown, to refuse it: "Two files are in this folder". Return nothing to allow it.
	 */
	check?: (step: UndoStep<Data>, direction: UndoDirection) => string | null | undefined;
	/** Replacement texts for the other reasons, for translation. */
	messages?: Partial<Record<Exclude<UndoRefusal, "blocked">, string>>;
}

/** Return value of {@link useUndo}. The functions stay the same between renders. */
export interface UseUndoReturn<Data = undefined> {
	/** Every step that is kept, the last taken at the end. */
	steps: ReadonlyArray<UndoStep<Data>>;
	/** Whether there is a step for `undo()`. `check` can still refuse it. */
	canUndo: boolean;
	/** Whether there is a step for `redo()`. `check` can still refuse it. */
	canRedo: boolean;
	/** Make a change by calling its `redo`, and record it. Returns the id of the step. */
	run: (change: UndoChange<Data>) => number;
	/** Record a change that was already made. Returns the id of the step. */
	record: (change: UndoChange<Data>) => number;
	/** Undo the step with this id, or the last one. */
	undo: (id?: number) => UndoResult<Data>;
	/** Redo the step with this id, or the one undone last. */
	redo: (id?: number) => UndoResult<Data>;
	/** Say that something changed outside the record, such as by a server. Older steps on it cannot be undone. */
	touch: (keys: readonly string[]) => void;
	/** Forget every step, for when everything is replaced. */
	clear: () => void;
}

const DEFAULT_LIMIT = 50;

const DEFAULT_MESSAGES: Record<Exclude<UndoRefusal, "blocked">, string> = {
	changed: "This was changed again since.",
	repeated: "This was already done.",
	gone: "This step is not kept any more.",
	empty: "There is nothing to undo or redo.",
};

/** A step with what is needed to take it. */
interface Entry<Data> {
	step: UndoStep<Data>;
	undo: () => void;
	redo: () => void;
	/** For each key, its version before and after the change. */
	versions: ReadonlyMap<string, { before: number; after: number }>;
}

/**
 * The record itself. `entries` is in the order the steps were last taken.
 *
 * Each key has a version. A change gives its keys a new one, and an undo puts
 * the one from before back. So a step can be undone when its keys still have
 * the version it gave them, whatever else happened in between.
 */
interface Journal<Data> {
	entries: ReadonlyArray<Entry<Data>>;
	versions: Map<string, number>;
	count: number;
}

/**
 * A fresh record.
 * @returns A journal without steps
 */
function emptyJournal<Data>(): Journal<Data> {
	return { entries: [], versions: new Map(), count: 0 };
}

/**
 * A record of changes in which each undo takes back only its own step, also
 * when it is not the newest. A step is refused, with a reason to show, when
 * what it changed was changed again since, or when `check` says that something
 * hangs on it.
 *
 * It holds no state of yours: `undo` and `redo` of each change do the work.
 * @param options - Limit, check and texts
 * @returns The steps, and the functions to add, undo and redo them
 * @example
 * ```tsx
 * const history = useUndo();
 * const id = history.run({
 *   label: "Remove Milk",
 *   keys: ["item:milk"],
 *   redo: () => setItems((items) => items.filter((item) => item !== "Milk")),
 *   undo: () => setItems((items) => [...items, "Milk"]),
 * });
 * toast("Milk removed", {
 *   action: {
 *     label: "Undo",
 *     onClick: () => {
 *       const result = history.undo(id);
 *       if (!result.ok) toast.error(result.message);
 *     },
 *   },
 * });
 * ```
 */
export function useUndo<Data = undefined>(options: UseUndoOptions<Data> = {}): UseUndoReturn<Data> {
	const [initial] = React.useState(() => emptyJournal<Data>());
	// The record lives in a ref and not in state, so that a second press in the
	// same tick, or a toast from an old render, meets the record as it is now.
	const journalRef = React.useRef(initial);
	const [entries, setEntries] = React.useState(initial.entries);
	const optionsRef = React.useRef(options);
	React.useEffect(() => {
		optionsRef.current = options;
	});

	const actions = React.useMemo(() => {
		const save = (next: ReadonlyArray<Entry<Data>>) => {
			const journal = journalRef.current;
			journal.entries = next;
			// A key that no step names needs no version.
			for (const key of journal.versions.keys()) {
				if (!next.some((entry) => entry.versions.has(key))) journal.versions.delete(key);
			}
			setEntries(next);
		};

		// Give keys a new version. Undone steps on them can never be redone, so they go.
		const advance = (keys: readonly string[]) => {
			const journal = journalRef.current;
			journal.count += 1;
			const versions = new Map<string, { before: number; after: number }>();
			// A key named twice is one key.
			for (const key of new Set(keys)) {
				versions.set(key, { before: journal.versions.get(key) ?? 0, after: journal.count });
				journal.versions.set(key, journal.count);
			}
			const kept = journal.entries.filter(
				(entry) => entry.step.state !== "undone" || !keys.some((key) => entry.versions.has(key)),
			);
			return { versions, kept };
		};

		const record = ({ label, keys, undo, redo, data }: UndoChange<Data>): number => {
			const { versions, kept } = advance(keys);
			const id = journalRef.current.count;
			const entry: Entry<Data> = { step: { id, label, keys: [...keys], data, state: "done" }, undo, redo, versions };
			const limit = Math.max(1, optionsRef.current.limit ?? DEFAULT_LIMIT);
			save([...kept, entry].slice(-limit));
			return id;
		};

		const take = (direction: UndoDirection, id: number | undefined): UndoResult<Data> => {
			const journal = journalRef.current;
			const from = direction === "undo" ? "done" : "undone";
			const entry =
				id === undefined
					? journal.entries.filter(({ step }) => step.state === from).at(-1)
					: journal.entries.find(({ step }) => step.id === id);
			const refuse = (reason: Exclude<UndoRefusal, "blocked">): UndoResult<Data> => ({
				ok: false,
				reason,
				message: optionsRef.current.messages?.[reason] ?? DEFAULT_MESSAGES[reason],
				...(entry ? { step: entry.step } : {}),
			});
			if (!entry) return refuse(id === undefined ? "empty" : "gone");
			if (entry.step.state === "overtaken") return refuse("changed");
			if (entry.step.state !== from) return refuse("repeated");

			for (const [key, { before, after }] of entry.versions) {
				const expected = direction === "undo" ? after : before;
				if ((journal.versions.get(key) ?? 0) !== expected) return refuse("changed");
			}
			const message = optionsRef.current.check?.(entry.step, direction);
			if (message) return { ok: false, reason: "blocked", message, step: entry.step };

			const step: UndoStep<Data> = { ...entry.step, state: direction === "undo" ? "undone" : "done" };
			const previous = journal.entries;
			const taken = [...previous.filter((other) => other !== entry), { ...entry, step }];
			for (const [key, { before, after }] of entry.versions) {
				journal.versions.set(key, direction === "undo" ? before : after);
			}
			// Written down before the caller's part, which may itself call `clear` or
			// `touch`: those then find the record as it is, and have the last word.
			save(taken);
			try {
				entry[direction]();
			} catch (error) {
				// The step stays as it was, unless the caller's part changed the record.
				if (journal.entries === taken) {
					for (const [key, { before, after }] of entry.versions) {
						journal.versions.set(key, direction === "undo" ? after : before);
					}
					save(previous);
				}
				throw error;
			}
			return { ok: true, step };
		};

		return {
			record,
			run: (change: UndoChange<Data>): number => {
				change.redo();
				return record(change);
			},
			undo: (id?: number) => take("undo", id),
			redo: (id?: number) => take("redo", id),
			touch: (keys: readonly string[]): void => {
				const { kept } = advance(keys);
				// From new to old: under a step that can never be undone, the older
				// ones on its keys are stuck as well.
				const stuck = new Set(keys);
				const next = [...kept];
				for (let index = next.length - 1; index >= 0; index -= 1) {
					const entry = next[index];
					if (entry?.step.state !== "done" || !entry.step.keys.some((key) => stuck.has(key))) continue;
					for (const key of entry.step.keys) stuck.add(key);
					next[index] = { ...entry, step: { ...entry.step, state: "overtaken" } };
				}
				save(next);
			},
			clear: (): void => save([]),
		};
	}, []);

	return React.useMemo(
		() => ({
			...actions,
			steps: entries.map((entry) => entry.step),
			canUndo: entries.some(({ step }) => step.state === "done"),
			canRedo: entries.some(({ step }) => step.state === "undone"),
		}),
		[actions, entries],
	);
}
