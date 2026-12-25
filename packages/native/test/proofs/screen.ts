import { act, screen } from "@testing-library/react-native";
import { BackHandler, Linking } from "react-native";
import { isForced } from "./jsx-runtime.js";

/** One element of the host tree. */
export type Host = ReturnType<typeof screen.container.queryAll>[number];

/** What a screen reader is told about one control. */
export interface Control {
	/** Its place among the controls. */
	index: number;
	/** What kind of control it is. */
	role: string;
	/** Its accessible name. */
	name: string;
	/** Whether it is announced as unavailable. */
	disabled: boolean;
	/** Its on or off state, if it has one. */
	checked: unknown;
	/** Its chosen state, if it has one. */
	selected: unknown;
	/** Its open state, if it has one. */
	expanded: unknown;
	/** Text in a field. */
	value: unknown;
	/** Whether a screen reader stops on it. A backdrop, for one, only takes taps. */
	accessible: boolean;
	/** Whether something around it is itself a stop, which hides it from VoiceOver. */
	buried: boolean;
	/** Whether it belongs to the component that has options forced on to it. */
	forced: boolean;
	/** Nearest radio group, as a position in the tree, or -1. */
	group: number;
}

/** What the laws read from the screen. */
export interface Reading {
	/** Every control. */
	controls: Control[];
	/** Every open dialog: its name. */
	dialogs: string[];
	/** All text on the screen. */
	text: string;
	/** Errors and warnings since the last reading. */
	complaints: string[];
}

/** What listens to the back button. */
type BackHandlerFunction = Parameters<typeof BackHandler.addEventListener>[1];

/** Things that happen on a real device but have no element. */
const back: BackHandlerFunction[] = [];
/** Errors and warnings not yet read. */
const complaints: string[] = [];

/**
 * Stand in for the parts of the device that Jest does not have: Android's
 * back button. Also start to collect every error and warning.
 */
export function startDevice(): void {
	jest.useFakeTimers({ now: new Date("2026-06-15T10:00:00Z") });
	jest.spyOn(Math, "random").mockReturnValue(0.42);
	jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
		back.push(handler);
		return {
			remove: () => {
				const at = back.indexOf(handler);
				if (at >= 0) back.splice(at, 1);
			},
		};
	});
	// Jest lays nothing out. Say where everything is, or an anchored overlay never appears.
	const methods: { default: { measure: jest.Mock } } = jest.requireMock("@react-native/jest-preset/jest/MockNativeMethods");
	methods.default.measure.mockImplementation((answer: (...box: number[]) => void) => answer(0, 0, 200, 40, 16, 100));
	// The preset's stand-in gives nothing back; a real device gives a promise.
	jest.spyOn(Linking, "openURL").mockResolvedValue();
	for (const level of ["error", "warn"] as const) {
		jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
			complaints.push(args.map(String).join(" ").slice(0, 400));
		});
	}
}

/**
 * Errors and warnings since this was last asked.
 * @returns The messages
 */
export function takeComplaints(): string[] {
	return complaints.splice(0);
}

/**
 * How many back-button listeners are attached.
 * @returns The count
 */
export function backListeners(): number {
	return back.length;
}

/** Press Android's back button: the newest listener that handles it wins. */
export async function pressBack(): Promise<void> {
	await act(async () => {
		for (const handler of [...back].reverse()) if (handler({ type: "hardwareBackPress", timeStamp: 0 })) return;
	});
}

/** Elements already told their size. */
const placed = new WeakSet<Host>();

/** Tell new elements their size, and let a second pass, so that animations and delayed work end. */
export async function settle(): Promise<void> {
	await act(async () => {
		for (const host of everything()) {
			const { onLayout } = host.props;
			if (placed.has(host) || typeof onLayout !== "function") continue;
			placed.add(host);
			onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 40 } } });
		}
	});
	await act(async () => {
		await jest.advanceTimersByTimeAsync(1000);
	});
}

/**
 * All text inside an element.
 * @param host - The element
 * @returns Its text, with one space between parts
 */
export function textOf(host: Host): string {
	return host.children
		.map((child) => (typeof child === "string" ? child : textOf(child)))
		.filter(Boolean)
		.join(" ");
}

/**
 * Every element on the screen, in order.
 * @returns The elements
 */
export function everything(): Host[] {
	return screen.container.queryAll(() => true);
}

/**
 * Whether an element can be tapped or typed in.
 * @param host - The element
 * @returns True for a control
 */
function isControl(host: Host): boolean {
	return host.type === "TextInput" || typeof host.props.onClick === "function" || typeof host.props.onPress === "function";
}

/**
 * Whether an element or something around it is hidden from the user.
 * @param host - The element
 * @returns True when it can't be used
 */
function isInert(host: Host): boolean {
	for (let at: Host | null = host; at; at = at.parent) {
		if (at.props["aria-hidden"] === true || at.props.pointerEvents === "none") return true;
	}
	return false;
}

/**
 * Whether something around an element is a stop for the screen reader. iOS
 * then reads that as one thing, and nothing inside it can be reached. Links
 * inside text are the exception: React Native offers those separately.
 * @param host - The element
 * @returns True when VoiceOver can't get to it
 */
function isBuried(host: Host): boolean {
	const inText = host.type === "Text" && host.props.role === "link";
	for (let at = host.parent; at; at = at.parent) {
		if (at.props.accessible === true && !(inText && at.type === "Text")) return true;
	}
	return false;
}

/**
 * Every control on the screen, in order.
 * @returns The elements
 */
export function controlElements(): Host[] {
	return everything().filter((host) => isControl(host) && !isInert(host));
}

/**
 * The accessible name of an element, as React Native gives it to the device.
 * @param host - The element
 * @returns The name, or an empty string
 */
export function nameOf(host: Host): string {
	const { props } = host;
	const by: unknown = props["aria-labelledby"] ?? props.accessibilityLabelledBy;
	if (by) {
		const ids = Array.isArray(by) ? by : [by];
		const found = everything().filter(({ props: { nativeID, id } }) => ids.includes(nativeID) || ids.includes(id));
		return found.map(textOf).join(" ").trim();
	}
	const own: unknown = props["aria-label"] ?? props.accessibilityLabel;
	if (typeof own === "string") return own.trim();
	return host.type === "TextInput" ? String(props.placeholder ?? "").trim() : textOf(host).trim();
}

/**
 * Read one state, from the ARIA prop or React Native's own.
 * @param host - The element
 * @param state - Such as `checked`
 * @returns The value, or null when it isn't given
 */
function stateOf(host: Host, state: string): unknown {
	const held: unknown = host.props.accessibilityState;
	const native = typeof held === "object" && held !== null ? Reflect.get(held, state) : undefined;
	return host.props[`aria-${state}`] ?? native ?? null;
}

/**
 * Read what a screen reader is told about the whole screen.
 * @returns The reading
 */
export function read(): Reading {
	const all = everything();
	const roleOf = (host: Host) => String(host.props.role ?? host.props.accessibilityRole ?? "");
	return {
		controls: controlElements().map((host, index) => {
			let group: Host | null = host.parent;
			while (group && roleOf(group) !== "radiogroup") group = group.parent;
			return {
				index,
				role: host.type === "TextInput" ? "textbox" : roleOf(host),
				name: nameOf(host),
				disabled: stateOf(host, "disabled") === true || host.props.editable === false,
				checked: stateOf(host, "checked"),
				selected: stateOf(host, "selected"),
				expanded: stateOf(host, "expanded"),
				value: host.props.value ?? null,
				accessible: host.type === "TextInput" || host.props.accessible !== false,
				buried: isBuried(host),
				forced: isForced(host),
				group: group ? all.indexOf(group) : -1,
			};
		}),
		dialogs: all.filter((host) => /^(alert)?dialog$/.test(roleOf(host))).map((host) => nameOf(host)),
		text: screen.container.children.map((child) => (typeof child === "string" ? child : textOf(child))).join(" "),
		complaints: takeComplaints(),
	};
}
