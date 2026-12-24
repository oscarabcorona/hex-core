import { screen } from "@testing-library/react-native";
import { backListeners } from "./screen.js";

/** The parts of a React fiber read here. */
interface Fiber {
	tag: number;
	memoizedState: unknown;
	child: Fiber | null;
	sibling: Fiber | null;
	return: Fiber | null;
}

/**
 * Whether a value is an object.
 * @param value - Anything
 * @returns True for any non-null object
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

/**
 * Whether a value is a React fiber.
 * @param value - Anything
 * @returns True when it has a fiber's fields
 */
function isFiber(value: unknown): value is Fiber {
	return isRecord(value) && "tag" in value && "child" in value && "return" in value;
}

/**
 * Write a value as text, equal for equal values.
 * @param value - The value
 * @param depth - Levels left to open
 * @returns The text
 */
function describe(value: unknown, depth = 6): string {
	if (typeof value === "function") return "fn";
	if (typeof value === "string") return JSON.stringify(value);
	if (!isRecord(value)) return String(value);
	if ("$$typeof" in value) return "element";
	if (Object.prototype.toString.call(value) === "[object Date]") return `date:${Number(value)}`;
	if (isFiber(value) || "unstable_fiber" in value) return "host";
	// An animated value: where it is now.
	if (typeof value.__getValue === "function") return `animated:${describe(value.__getValue(), depth - 1)}`;
	// Too deep to open further. Its plain values still tell two states apart.
	if (depth === 0) {
		const plain = Object.keys(value).sort().filter((key) => !isRecord(value[key]) && typeof value[key] !== "function");
		return `deep{${plain.map((key) => `${key}:${String(value[key])}`).join()}}`;
	}
	if (value instanceof Map || value instanceof Set) return `all${describe([...value], depth - 1)}`;
	if (Array.isArray(value)) return `[${value.map((item) => describe(item, depth - 1)).join()}]`;
	return `{${Object.keys(value)
		.sort()
		.map((key) => `${key}:${describe(value[key], depth - 1)}`)
		.join()}}`;
}

/**
 * Collect the state and refs of every mounted component, so that two states
 * that only look the same are not treated as one.
 * @returns The hook values as text
 */
function hookState(): string {
	const [host] = screen.container.queryAll(() => true);
	const start: unknown = host?.unstable_fiber;
	if (!isFiber(start)) throw new Error("React's internals have moved; the state key would miss hook state");
	let top = start;
	while (top.return) top = top.return;
	const holder: unknown = Reflect.get(top, "stateNode");
	const live: unknown = isRecord(holder) ? holder.current : null;
	if (!isFiber(live)) throw new Error("React's internals have moved; the state key would miss hook state");
	const out: string[] = [];
	const visit = (from: Fiber | null): void => {
		for (let node = from; node; node = node.sibling) {
			// Function components, forward refs and memos keep a list of hooks; classes keep their state.
			if ([0, 11, 15].includes(node.tag)) {
				let hook = node.memoizedState;
				while (isRecord(hook) && "queue" in hook) {
					const held = hook.memoizedState;
					if (hook.queue !== null || (isRecord(held) && Object.keys(held).join() === "current")) out.push(describe(held));
					hook = hook.next;
				}
			} else if (node.tag === 1) out.push(describe(node.memoizedState));
			visit(node.child);
		}
	};
	visit(live);
	return out.join("|");
}

/**
 * Identify the current state: what is on the screen, React's hooks, running
 * timers and the back button's listeners.
 * @returns Equal text for equal states
 */
export function stateKey(): string {
	const tree = JSON.stringify(screen.toJSON(), (_key, value: unknown) =>
		typeof value === "function" ? "fn" : isRecord(value) && typeof value.__getValue === "function" ? describe(value) : value,
	);
	const ids = new Map<string, number>();
	return [tree, hookState(), jest.getTimerCount(), backListeners()].join("\n").replace(/_r_[0-9a-z]+_/g, (id) => {
		if (!ids.has(id)) ids.set(id, ids.size);
		return `#${ids.get(id)}`;
	});
}
