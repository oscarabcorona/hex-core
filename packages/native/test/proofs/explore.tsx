import { PortalHost } from "@rn-primitives/portal";
import { act, cleanup, fireEvent, render, userEvent } from "@testing-library/react-native";
import type { ComponentType } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LAWS, type Law, type Step } from "./laws.js";
import { backListeners, controlElements, pressBack, read, settle, takeComplaints } from "./screen.js";
import { stateKey } from "./state.js";

/** One broken law, with the shortest known way to break it. */
export interface Breach {
	/** The law in words. */
	law: string;
	/** The actions, from a fresh mount. */
	steps: string[];
	/** What was seen. */
	detail: string;
}

/** What an exploration covered. */
export interface Exploration {
	/** Distinct states reached. */
	states: number;
	/** State and action pairs checked. */
	steps: number;
	/** True when no new state was left. */
	complete: boolean;
	/** Otherwise, every sequence of up to this many actions was covered. */
	depth: number;
	/** Laws broken. */
	broken: Breach[];
}

/** Something a user can do now. */
interface Move {
	name: string;
	action: NonNullable<Step["action"]>;
	run: () => Promise<unknown>;
}

/** A phone with a notch and a home bar. */
const PHONE = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** Text a user might type: a word, only spaces, and nothing. */
const TYPED = ["ab", "  ", ""];

/**
 * Everything a user can do on this screen.
 * @returns The moves, with unique names
 */
function moves(): Move[] {
	const hosts = controlElements();
	const { controls } = read();
	const all = hosts.flatMap((host, i): Move[] => {
		const control = controls[i];
		if (!control) return [];
		const label = `${control.role} "${control.name}" (${i + 1})`;
		if (control.role === "textbox") {
			if (control.disabled) return [];
			return TYPED.map((text) => ({
				name: `type "${text}" in ${label}`,
				action: { kind: "type", control, text },
				run: () => fireEvent.changeText(host, text),
			}));
		}
		const click: unknown = host.props.onClick;
		if (control.disabled) {
			// Straight to the handler: a screen reader's tap doesn't go through the touch system.
			const run = async () => {
				await act(async () => {
					if (typeof click === "function") click({ nativeEvent: {}, stopPropagation: () => undefined, preventDefault: () => undefined });
				});
			};
			return [{ name: `force ${label}`, action: { kind: "force", control }, run }];
		}
		return [
			{ name: `press ${label}`, action: { kind: "press", control }, run: () => userEvent.press(host) },
			{ name: `hold ${label}`, action: { kind: "hold", control }, run: () => userEvent.longPress(host) },
		];
	});
	return backListeners() > 0 ? [...all, { name: "press back", action: { kind: "back" }, run: pressBack }] : all;
}

/**
 * Put a component on a fresh screen, with the providers every app needs.
 * @param Subject - The component
 */
export async function mount(Subject: ComponentType): Promise<void> {
	takeComplaints();
	await render(
		<SafeAreaProvider initialMetrics={PHONE}>
			<Subject />
			<PortalHost />
		</SafeAreaProvider>,
	);
	await settle();
}

/**
 * Take the component off, and look for what it left behind.
 * @returns What was left, or null
 */
export async function unmount(): Promise<string | null> {
	await cleanup();
	await act(async () => {
		await jest.advanceTimersByTimeAsync(1000);
	});
	const left = [`${backListeners()} back listeners`, `${jest.getTimerCount()} timers`, ...takeComplaints()].filter((what) => !what.startsWith("0 "));
	jest.clearAllTimers();
	return left.length > 0 ? left.join("\n") : null;
}

/** How far to explore. */
export interface Limits {
	/** Most state and action pairs to try. */
	steps: number;
	/** Longest sequence of actions to try. */
	depth?: number;
	/** Laws to check. */
	laws?: readonly Law[];
}

/**
 * Visit every state a user can reach, nearest first, and check every law at every step.
 * @param Subject - The component
 * @param limits - How far to explore
 * @returns What was covered
 */
export async function explore(Subject: ComponentType, { steps: limit, depth: deepest = Number.POSITIVE_INFINITY, laws = LAWS }: Limits): Promise<Exploration> {
	const broken = new Map<string, Breach>();
	const report = (law: string, steps: string[], detail: string) => {
		if (!broken.has(law)) broken.set(law, { law, steps, detail: detail.slice(0, 1500) });
	};
	const check = (step: Step, trail: string[]) => {
		for (const law of laws) {
			const fault = law.broken(step);
			if (fault) report(law.name, trail, fault);
		}
	};
	const finish = async (trail: string[]) => {
		const left = await unmount();
		if (left) report("nothing is left behind after it is removed", trail, left);
	};
	const take = async (name: string, trail: string[]) => {
		const move = moves().find((candidate) => candidate.name === name);
		if (!move) throw new Error(`Not repeatable: ${[...trail, name].join(" → ")}`);
		const before = read();
		await move.run();
		await settle();
		check({ before, action: move.action, after: read() }, [...trail, name]);
	};

	await mount(Subject);
	check({ before: null, action: null, after: read() }, []);
	const known = new Set([stateKey()]);
	const queue = [{ key: stateKey(), trail: [] as string[], names: moves().map(({ name }) => name) }];
	let steps = 0;
	let depth = Number.POSITIVE_INFINITY;
	// A queue visits the nearest states first, so stopping early still covers all short sequences.
	outer: for (const { key, trail, names } of queue) {
		for (const name of names) {
			if (steps >= limit || trail.length >= deepest) {
				depth = trail.length;
				break outer;
			}
			// Always from a fresh mount: every state is reached again, which checks that it can be.
			await finish(trail);
			await mount(Subject);
			for (const [i, step] of trail.entries()) await take(step, trail.slice(0, i));
			if (stateKey() !== key) throw new Error(`Not repeatable: ${trail.join(" → ") || "just mounted"}\n${key}\n---\n${stateKey()}`);
			await take(name, trail);
			steps += 1;
			const next = stateKey();
			if (known.has(next)) continue;
			known.add(next);
			queue.push({ key: next, trail: [...trail, name], names: moves().map((move) => move.name) });
		}
	}
	await finish([]);
	return { states: known.size, steps, complete: depth === Number.POSITIVE_INFINITY, depth, broken: [...broken.values()] };
}
