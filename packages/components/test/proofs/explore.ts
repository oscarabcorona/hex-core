import { act, cleanup } from "@testing-library/react";

/** Something a user can do to the mounted component. */
export interface Action {
	/** Words for the report, such as `press Escape`. */
	name: string;
	/** Do it. Does nothing when the target is not on the page. */
	run: () => Promise<void>;
}

/** A freshly mounted component, ready to explore. */
export interface Subject<Reading> {
	/**
	 * Everything a user can do: a fixed list, or a function of what is on the
	 * page now. Names are unique, and equal states must give equal lists.
	 */
	actions: readonly Action[] | (() => readonly Action[]);
	/** Read what the laws need from the page. */
	read: () => Reading;
	/** Calls made to the consumer since the last time this was asked. */
	takeCalls: () => readonly unknown[];
}

/** What a law sees: one step, and the state on each side of it. */
export interface Step<Reading> {
	/** State before the action, or null right after mounting. */
	before: Reading | null;
	/** The action taken, or null right after mounting. */
	action: string | null;
	/** State after the action. */
	after: Reading;
	/** Calls the component made to its consumer during the action. */
	calls: readonly unknown[];
}

/** Something that must be true of every step. */
export interface Law<Reading> {
	/** The law in words. */
	name: string;
	/** Whether the step obeys it. */
	holds: (step: Step<Reading>) => boolean;
}

/** Result of an exploration that broke no law. */
export interface Exploration {
	/** Distinct states reached. */
	states: number;
	/** State and action pairs checked. */
	steps: number;
	/** True when no new state is left, so sequences of every length are covered. */
	complete: boolean;
	/** Otherwise, every sequence of up to this many actions is covered. */
	depth: number;
	/** Laws broken, when they are collected instead of thrown. */
	broken: Breach[];
	/** Broken laws that were excused, each reason once. */
	excused: { law: string; why: string }[];
}

/** One broken law, with the shortest known way to break it. */
export interface Breach {
	/** The law in words. */
	law: string;
	/** The actions, from a fresh mount. */
	steps: string[];
	/** What was seen. */
	detail: string;
}

/** Limits and hooks for an exploration. */
export interface ExploreOptions {
	/** Most states to visit. */
	states?: number;
	/** Most state and action pairs to try. */
	steps?: number;
	/** Report broken laws in the result instead of throwing at the first. */
	collect?: boolean;
	/** Gives the reason when a breach is a known and accepted one. Asked for every breach, so that one excuse never hides another fault. */
	excuse?: (breach: Breach) => string | undefined;
	/** Wait for the page to come to rest after an action. */
	settle?: () => Promise<void>;
	/** Set for markup without React, whose state is all in the page and its scripts. */
	plain?: boolean;
	/** Called with the page in each new state. */
	onState?: () => void;
	/** Called after a component is taken off the page. Returns what it left behind, if anything. */
	onUnmount?: () => Promise<string | null>;
}

/** The parts of a React fiber that are read here. */
export interface Fiber {
	tag: number;
	type: unknown;
	stateNode: unknown;
	memoizedState: unknown;
	child: Fiber | null;
	sibling: Fiber | null;
}

/** One hook in a fiber's list. */
interface Hook {
	memoizedState: unknown;
	queue: unknown;
	next: Hook | null;
}

const FUNCTION_COMPONENT = 0;
const FORWARD_REF = 11;
const SIMPLE_MEMO = 15;

/**
 * Components of our dependencies whose number state is only a serial number,
 * different on every mount. The value names an element or a lock and is
 * never compared by size, so it does not change what the component does.
 */
const SERIAL_NUMBERS: ReadonlySet<string> = new Set([
	// react-remove-scroll: `useState(idCounter++)`, used in a class name.
	"RemoveScrollSideCar",
]);

/**
 * Whether a value is an object with string keys.
 * @param value - The value
 * @returns True for any non-null object
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

/**
 * Whether a value is a React fiber.
 * @param value - The value
 * @returns True when it has a fiber's fields
 */
function isFiber(value: unknown): value is Fiber {
	return isRecord(value) && "tag" in value && "child" in value && "sibling" in value;
}

/**
 * Whether a value is a hook record.
 * @param value - The value
 * @returns True when it has a hook's fields
 */
function isHook(value: unknown): value is Hook {
	return isRecord(value) && "memoizedState" in value && "queue" in value && "next" in value;
}

/**
 * Where a node sits in the page, so that it can be compared across mounts.
 * @param node - The code it comes from
 * @returns Child positions from the root, or `detached`
 */
function pathOf(node: Node | null): string {
	if (!node) return "none";
	if (!node.isConnected) return "detached";
	const path: number[] = [];
	let current: Node = node;
	while (current.parentNode) {
		path.unshift([...current.parentNode.childNodes].findIndex((child) => child === current));
		current = current.parentNode;
	}
	return path.join(".");
}

/**
 * Write a value held by a hook as text.
 * @param value - The value
 * @param depth - Levels left to open
 * @returns Equal text for equal values
 */
function describe(value: unknown, depth = 4): string {
	// The test clock has a Date of its own, so ask for the kind and not the class.
	if (Object.prototype.toString.call(value) === "[object Date]") return `date:${Number(value)}`;
	if (value instanceof Node) return `node:${pathOf(value)}`;
	if (typeof value === "function") return "fn";
	if (typeof value === "string") return JSON.stringify(value);
	if (!isRecord(value)) return String(value);
	if ("$$typeof" in value) return "element";
	// TanStack's list of who listens to a value. It counts every read, which changes nothing.
	if ("nextSub" in value && "prevSub" in value) return "listeners";
	// Too deep to open further. Its plain values still tell two states apart.
	if (depth === 0) {
		const plain = Object.keys(value).sort().filter((key) => !isRecord(value[key]) && typeof value[key] !== "function");
		return `deep{${plain.map((key) => `${key}:${String(value[key])}`).join()}}`;
	}
	// Where a motion timeline started. The time it has run for is kept beside it.
	if (Object.keys(value).sort().join() === "clock,t") return `{t:${String(value.t)}}`;
	if (value instanceof Map) return `map${describe([...value], depth - 1)}`;
	if (value instanceof Set) return `set${describe([...value], depth - 1)}`;
	if (Array.isArray(value)) return `[${value.map((item) => describe(item, depth - 1)).join()}]`;
	return `{${Object.keys(value)
		.sort()
		.map((key) => `${key}:${describe(value[key], depth - 1)}`)
		.join()}}`;
}

/**
 * Find the live tree of a mounted component.
 * @param container - Where React is mounted
 * @returns The root fiber
 */
export function rootFiber(container: Element): Fiber {
	const key = Object.keys(container).find((name) => name.startsWith("__reactContainer$"));
	const start: unknown = key ? Reflect.get(container, key) : null;
	if (!isFiber(start)) throw new Error("React's internals have moved; the state key would miss hook state");
	// The container keeps pointing at the first fiber; the live one is on the root.
	const root: unknown = Reflect.get(start, "stateNode");
	const live: unknown = isRecord(root) ? root.current : null;
	if (!isFiber(live)) throw new Error("React's internals have moved; the state key would miss hook state");
	return live;
}

/**
 * Collect the state and refs of every mounted component. This is what keeps
 * two states that only look the same from being treated as one.
 * @param container - Where React is mounted
 * @returns The hook values as text
 */
function hookState(container: Element): string {
	const live = rootFiber(container);
	const out: string[] = [];
	const visit = (fiber: Fiber | null): void => {
		for (let node = fiber; node; node = node.sibling) {
			if (node.tag === FUNCTION_COMPONENT || node.tag === FORWARD_REF || node.tag === SIMPLE_MEMO) {
				let hook = node.memoizedState;
				const serial = typeof node.type === "function" && SERIAL_NUMBERS.has(node.type.name);
				while (isHook(hook)) {
					const held = hook.memoizedState;
					const isRef = isRecord(held) && Object.keys(held).join() === "current";
					if (hook.queue !== null || isRef) {
						out.push(serial && typeof held === "number" ? "serial" : describe(held));
					}
					hook = hook.next;
				}
			}
			visit(node.child);
		}
	};
	visit(live);
	return out.join("|");
}

/**
 * Where the text cursor is in a field, and what the field shows before that
 * is a valid value. `user-event` keeps both on the element, as a browser
 * keeps them inside it.
 * @param field - A form field
 * @returns Equal text for equal carets
 */
function caretIn(field: Element): string {
	const kept = (what: RegExp): unknown => {
		const symbol = Object.getOwnPropertySymbols(field).find(({ description }) => what.test(description ?? ""));
		return symbol && Reflect.get(field, symbol);
	};
	const own = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? [field.selectionStart ?? 0, field.selectionEnd ?? 0] : [0, 0];
	const selection = kept(/displayed selection/i);
	const [start, end] = isRecord(selection) ? [selection.anchorOffset, selection.focusOffset] : own;
	return `${start}-${end}/${kept(/displayed value/i) ?? ""}`;
}

/**
 * What text is selected on the page.
 * @returns Equal text for equal selections
 */
function selectedText(): string {
	const selection = document.getSelection();
	// An empty selection outside a field can't be seen, and does nothing.
	if (!selection || selection.isCollapsed) return "";
	return [pathOf(selection.anchorNode), selection.anchorOffset, pathOf(selection.focusNode), selection.focusOffset].join();
}

/**
 * How long each running timer has left, when the test controls the clock.
 * @returns The times in order, or nothing on the real clock
 */
function pendingTimers(): string {
	const clock: unknown = Reflect.get(globalThis.setTimeout, "clock");
	if (!isRecord(clock) || !isRecord(clock.timers)) return "";
	const now = Number(clock.now);
	const { timers } = clock;
	return (timers instanceof Map ? [...timers.values()] : Object.values(timers))
		// d3-timer looks at the clock once a second, for the whole page, from the first animation on.
		.filter((timer) => !(isRecord(timer) && typeof timer.func === "function" && timer.func.name === "poke"))
		.map((timer) => (isRecord(timer) ? Number(timer.callAt) - now : 0))
		.sort((a, b) => a - b)
		.join();
}

/**
 * Identify the current state: the page, the live form values, focus, the
 * caret, the pointer, running timers and React's hooks.
 * @param container - Where React is mounted
 * @param pointer - The element under the pointer
 * @param plain - Whether the markup has no React
 * @returns Equal text for equal states
 */
function stateKey(container: Element, pointer: Node | null, plain: boolean): string {
	const fields = [...document.querySelectorAll("input, textarea, select")].map((field) =>
		`${caretIn(field)}/${field instanceof HTMLInputElement
			? `${field.checked}/${field.defaultChecked}/${field.value}`
			: field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement
				? field.value
				: ""}`,
	);
	const raw = [
		[...document.body.attributes].map(({ name, value }) => (value ? `${name}=${value}` : "")).sort().join(" "),
		// input-otp copies the caret, which is read below, on to an attribute a moment later.
		document.body.innerHTML.replace(/ data-input-otp-ms[se]="\d+"/g, ""),
		selectedText(),
		pendingTimers(),
		fields.join(),
		pathOf(document.activeElement),
		pathOf(pointer),
		plain ? "" : hookState(container),
	].join("\n");
	// xterm and ProseMirror number their own things across mounts. The number is only a name.
	const text = raw.replace(/(blink_\w+?_|\w\$)\d+/g, "$1n");
	// `useId`, dnd-kit, xterm and sonner count up on every mount, so number the ids by first appearance.
	const ids = new Map<string, number>();
	return text.replace(/_r_[0-9a-z]+_|(?:DndLiveRegion|DndDescribedBy|DndContext|Droppable|Draggable|Sortable|xterm-dom-renderer-owner)-\d+|(?<=toastId:|dismissible:true,(?:error:"[^"]*",)?id:)\d+/g, (id) => {
		if (!ids.has(id)) ids.set(id, ids.size);
		return `#${ids.get(id)}`;
	});
}

/**
 * Show where two state keys part, to find what makes a component unrepeatable.
 * @param a - The first key
 * @param b - The second key
 * @returns The text around the first difference in each
 */
function difference(a: string, b: string): string {
	let i = 0;
	while (i < a.length && a[i] === b[i]) i += 1;
	return `Before: …${a.slice(Math.max(0, i - 80), i + 80)}…\nNow: …${b.slice(Math.max(0, i - 80), i + 80)}…`;
}

/** Let pending updates finish. */
const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

/** Mounting again is about as slow as this many actions. */
const REMOUNT_COST = 3;

/**
 * Visit every state a user can reach, try every action in each one, and
 * check every law at every step.
 *
 * Runs the shipped component itself. When no new state appears, every
 * sequence of these actions, of any length, has been covered.
 * @param mount - Mounts a fresh component into a container
 * @param laws - What must hold
 * @param options - Limits and hooks
 * @returns How much was covered
 * @throws When a law is broken, with the shortest known steps that break it
 */
export async function explore<Reading>(
	mount: () => { container: Element; subject: Subject<Reading> },
	laws: readonly Law<Reading>[],
	{ states: stateLimit = 5000, steps: stepLimit = Number.POSITIVE_INFINITY, collect = false, excuse, settle = tick, plain = false, onState, onUnmount }: ExploreOptions = {},
): Promise<Exploration> {
	/** Known moves: state, then action name, then the state it leads to. */
	const graph = new Map<string, Map<string, string>>();
	/** The actions each state offers. */
	const offered = new Map<string, readonly string[]>();
	/** Fewest actions known to reach each state. */
	const distance = new Map<string, number>();
	const broken = new Map<string, Breach>();
	const excused = new Map<string, { law: string; why: string }>();
	let pointer: Node | null = null;
	const onPointer = (event: Event) => {
		pointer = event.target instanceof Node ? event.target : null;
	};
	document.addEventListener("pointerover", onPointer, true);

	let live = mount();
	let trail: string[] = [];
	let first = "";
	let current = "";
	const remount = async () => {
		cleanup();
		document.getSelection()?.removeAllRanges();
		const left = await onUnmount?.();
		if (left) report("nothing is left behind after it is removed", trail, left);
		document.body.innerHTML = "";
		pointer = null;
		live = mount();
		trail = [];
		await settle();
	};
	/** Fewest actions known to repeat the step just taken: the way to its state, then the last action. */
	const shortest = (): string[] => {
		const last = trail.at(-1);
		if (last === undefined) return [];
		return [...(wayTo((at) => at === current) ?? trail.slice(0, -1)), last];
	};
	const report = (law: string, steps: string[], detail: string) => {
		const why = excuse?.({ law, steps, detail });
		if (why !== undefined) {
			excused.set(`${law}\n${why}`, { law, why });
			return;
		}
		if (!collect) throw new Error(`Broken: ${law}\nSteps: ${steps.join(" → ") || "just mounted"}\n${detail}`);
		const known = broken.get(law);
		if (!known || known.steps.length > steps.length) broken.set(law, { law, steps, detail });
	};
	const actionsNow = () => (typeof live.subject.actions === "function" ? live.subject.actions() : live.subject.actions);
	const check = (step: Step<Reading>) => {
		for (const law of laws) {
			if (law.holds(step)) continue;
			report(
				law.name,
				shortest(),
				`Before: ${JSON.stringify(step.before)}\nAfter: ${JSON.stringify(step.after)}\nCalls: ${JSON.stringify(step.calls)}`,
			);
		}
	};
	const take = async (name: string): Promise<string> => {
		const action = actionsNow().find((candidate) => candidate.name === name);
		if (!action) throw new Error(`Not repeatable: ${[...trail, name].join(" → ")}\n"${name}" is no longer offered`);
		const before = live.subject.read();
		live.subject.takeCalls();
		trail.push(name);
		await action.run();
		await settle();
		check({ before, action: action.name, after: live.subject.read(), calls: live.subject.takeCalls() });
		return stateKey(live.container, pointer, plain);
	};
	/**
	 * Shortest known way to a state, from the first one unless told otherwise.
	 * @param wanted - Whether a state is the one looked for
	 * @param from - Where to start
	 */
	const wayTo = (wanted: (state: string) => boolean, from = first): string[] | null => {
		const seen = new Set([from]);
		const queue: { at: string; path: string[] }[] = [{ at: from, path: [] }];
		for (const { at, path } of queue) {
			if (wanted(at)) return path;
			for (const [name, to] of graph.get(at) ?? []) {
				if (seen.has(to)) continue;
				seen.add(to);
				queue.push({ at: to, path: [...path, name] });
			}
		}
		return null;
	};
	const untried = (state: string) => (graph.get(state)?.size ?? 0) < (offered.get(state)?.length ?? 0);
	/** Fewest actions to any state with something left to try, or null when there is none. */
	const frontier = (): number | null => {
		let least: number | null = null;
		for (const [state, far] of distance) if (untried(state) && (least === null || far < least)) least = far;
		return least;
	};
	/**
	 * Remember a state and the actions it offers. Call with the page in it.
	 * @param state - The state
	 */
	const enter = (state: string) => {
		if (graph.has(state)) return;
		graph.set(state, new Map());
		offered.set(state, actionsNow().map(({ name }) => name));
		onState?.();
	};
	/**
	 * Record that a state can be reached in so many actions, and pass a shorter way on.
	 * @param state - The state
	 * @param far - How many actions away it is
	 */
	const reach = (state: string, far: number) => {
		const queue: [string, number][] = [[state, far]];
		for (const [at, steps] of queue) {
			if ((distance.get(at) ?? Number.POSITIVE_INFINITY) <= steps) continue;
			distance.set(at, steps);
			for (const to of graph.get(at)?.values() ?? []) queue.push([to, steps + 1]);
		}
	};

	try {
		await settle();
		check({ before: null, action: null, after: live.subject.read(), calls: live.subject.takeCalls() });
		first = stateKey(live.container, pointer, plain);
		enter(first);
		reach(first, 0);
		current = first;
		let steps = 0;
		for (;;) {
			// Finish everything near the start first, so that stopping early still covers all short sequences.
			const near = frontier();
			if (near === null || steps >= stepLimit || graph.size > stateLimit) {
				return { states: graph.size, steps, complete: near === null, depth: near ?? Number.POSITIVE_INFINITY, broken: [...broken.values()], excused: [...excused.values()] };
			}
			const wanted = (state: string) => untried(state) && distance.get(state) === near;
			let path = wayTo(wanted, current);
			const fresh = wayTo(wanted);
			if (!path || (fresh && fresh.length + REMOUNT_COST < path.length)) {
				path = fresh ?? [];
				await remount();
				current = first;
			}
			for (const name of path) {
				const expected = graph.get(current)?.get(name);
				const got = await take(name);
				// Same state, same action, other result: the key misses some state, so no proof.
				if (got !== expected) {
					throw new Error(`Not repeatable: ${shortest().join(" → ")}\n${difference(expected ?? "", got)}`);
				}
				current = got;
			}
			const moves = graph.get(current);
			if (!moves) throw new Error("Reached a state that was never recorded");
			const next = offered.get(current)?.find((name) => !moves.has(name));
			if (next === undefined) throw new Error("Nothing left to try here");
			const to = await take(next);
			steps += 1;
			moves.set(next, to);
			enter(to);
			reach(to, (distance.get(current) ?? 0) + 1);
			current = to;
		}
	} finally {
		document.removeEventListener("pointerover", onPointer, true);
		cleanup();
	}
}
