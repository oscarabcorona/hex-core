import { appendFileSync } from "node:fs";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { toast } from "sonner";
import { describe, expect, inject, it, vi } from "vitest";
import { type Action, type Breach, type Exploration, explore, type Law, type Subject } from "../explore.js";
import { record } from "../record.js";
import { controlsIn, elementsOf, handles, isInFrontOf, isReachable, LAYER, openModal, type Scope, scopeOf } from "./controls.js";
import { type Forced, force, reached } from "./inject.js";
import { type Item, PUBLIC, readCatalog, subjectsOf } from "./items.js";
import { contradictions, ITEM_LAWS, offLaw, type Reading, universalLaws } from "./laws.js";
import { layOut } from "./layout.js";
import { brief, inspectPage, TEST_ADVICE } from "./page.js";
import { toForced } from "./prove-options.js";
import { endAnimations } from "./setup.js";

/** State and action pairs to try for each item, before stopping at the depth reached. */
const STEPS = Number(process.env.PROOF_STEPS ?? 600);

/** The same with the item switched off, when most actions lead nowhere new. */
const OFF_STEPS = Math.min(STEPS, 200);

/** The clock starts here on every mount, so that dates and times repeat. */
const NOW = new Date("2026-03-11T10:00:00Z");

/** How long to let timers and animations run after each action, in milliseconds. */
const REST = 1000;

/** How long an overlay takes to animate in or out, in milliseconds. */
const ANIMATION = 200;

/** How long timers may run on after a component is gone, so that libraries put their own away. */
const UNMOUNT_REST = 10_000;

/** Keys that work anywhere. */
const ANYWHERE = ["Tab", "Shift+Tab", "Escape"];

/** Keys that need focus on something. */
const ON_FOCUS = ["Enter", "Space", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];

/** Where user-event throws on Home and End. They do nothing on these inputs, and are left out of the proof of rich text. */
const NO_CARET = "input[type=checkbox], input[type=radio], input[type=button], input[type=file], input[type=range], input[type=color], [contenteditable=true], [contenteditable=true] *";

/** Keys that edit text. */
const ON_TEXT = ["a", "1", "Backspace", "Delete"];

/** How `user-event` spells the keys that are not a plain name. */
const SPELLING: Readonly<Record<string, string>> = { "Shift+Tab": "{Shift>}{Tab}{/Shift}", Space: " ", a: "a", "1": "1" };

/** A law an item is allowed to break, and why. Every entry is listed in the report. */
interface Exception {
	/** The law in words. */
	law: string;
	/** What it looks like, so that nothing else slips through. */
	seen: RegExp;
	/** The action that leads to it, when only some do. */
	after?: RegExp;
	/** Why it is accepted. */
	why: string;
}

/** Items whose library keeps state where the state key can't see it, so nothing can be claimed about sequences. */
const NOT_PROVED: Readonly<Record<string, string>> = {
	"data-table": "dnd-kit keeps part of a keyboard drag outside React, so equal pages can behave differently, and reordering is the demo's only control",
	"code-block": "runs on the server only, so there are no actions to try. Its options are proved",
	"input-otp": "input-otp copies the caret into its own state at a moment that depends on earlier events",
	terminal: "xterm schedules its drawing from state outside React, so equal pages can behave differently",
};

/** Items whose option is not meant to stop everything, and why. Listed in the report. */
const OFF_EXCEPTIONS: Readonly<Record<string, string>> = {
	"conversation disabled": "documented: it turns off the composer only, so messages can still be read and unfolded",
	"rich-text disabled": "the toolbar marks the formatting at the caret, which a click on the text moves. The text itself never changes",
};

/** Accepted breaches of the other laws while an option is on. */
const OFF_BREACHES: Readonly<Record<string, readonly Exception[]>> = {
	"rich-text disabled": [
		{
			law: "a disabled control does nothing",
			seen: /^After: \{"focus":"a /m,
			after: /^click a "/,
			why: "a click on a link in the text moves the caret, and the toolbar marks the formatting there",
		},
	],
};

/** The law about messages, which are excused one by one. */
const NEVER_WARNS = "it never fails or warns";

/** Accepted breaches by item. */
const EXCEPTIONS: Readonly<Record<string, readonly Exception[]>> = {
	"floating-panel": ["using a control never leaves the keyboard nowhere", "a key never drops the keyboard's place"].map((law) => ({
		law,
		seen: /^After: \{"focus":"body"/m,
		after: /^(?:click button "Close panel"|press (?:Escape|Enter|Space))$/,
		why: "Documented: a panel that is open from the start has no opener to give focus back to",
	})),
	"context-menu": ["using a control never leaves the keyboard nowhere", "a key never drops the keyboard's place"].map((law) => ({
		law,
		seen: /^After: \{"focus":"body"/m,
		after: /^(?:click menuitem|press )/,
		why: "A right-click opens it from an area that can't take focus, so nothing had focus before to give it back to",
	})),
	"date-strip": [
		{
			law: "a disabled control does nothing",
			seen: /^Calls: \[\]$/m,
			after: /^(?:click button "|press (?:Enter|Space)$)/,
			why: "Documented: a closed day takes focus and says why it is closed. It is never chosen, and onValueChange is not called",
		},
	],
	sonner: [
		{
			law: "using a control never leaves the keyboard nowhere",
			seen: /^After: \{"focus":"body"/m,
			after: /^click button "/,
			why: "sonner removes a toast when its button is used, and gives focus back only if it came from the page",
		},
	],
	drawer: [
		{
			law: "nothing is left behind after it is removed",
			seen: /^body style pointer-events: auto;$/,
			why: "vaul leaves the browser's default value written on <body>, which changes nothing",
		},
	],
	resizable: [
		{
			law: "it never fails or warns",
			seen: /Previous layout not found for panel index/,
			why: "react-resizable-panels needs real sizes, and jsdom has none. Checked in the browser tests instead",
		},
	],
};

/** The real clock, kept before the test clock takes its place. */
const realTimeout = globalThis.setTimeout;

/** Let everything short finish, on the fake clock. */
const settle = async () => {
	// Separate steps, so that React takes an overlay away before the clock moves on.
	await act(async () => {
		await vi.advanceTimersByTimeAsync(ANIMATION);
	});
	await act(async () => endAnimations());
	await act(async () => {
		await vi.advanceTimersByTimeAsync(REST - ANIMATION);
		// jsdom sends some events, such as a caret move, on its own real clock.
		await new Promise((resolve) => realTimeout(resolve, 0));
	});
	vi.setSystemTime(NOW);
};

/**
 * Whether focus is somewhere that takes text.
 * @param element - The element with focus
 * @returns True for a text field
 */
function takesText(element: Element | null): boolean {
	return Boolean(element?.matches("textarea, [contenteditable=true], [role=spinbutton], input:not([type=checkbox], [type=radio], [type=button], [type=range])"));
}

/**
 * Click a disabled or read-only text field. user-event puts a caret in its text, which no
 * browser does, and throws where the text is longer than the field has nodes.
 * @param element - The field
 */
async function clickLocked(element: Element): Promise<void> {
	fireEvent.pointerDown(element);
	const { activeElement } = document;
	if (fireEvent.mouseDown(element)) {
		// A browser moves focus to a read-only field, and away from everything for a disabled one.
		if (element instanceof HTMLElement && !element.matches(":disabled")) act(() => element.focus());
		else if (activeElement instanceof HTMLElement) act(() => activeElement.blur());
	}
	fireEvent.pointerUp(element);
	fireEvent.mouseUp(element);
	fireEvent.click(element);
}

/**
 * Remove what differs between mounts from some markup.
 * @param html - The markup
 * @returns The same text for equal pages
 */
function withoutIds(html: string): string {
	const ids = new Map<string, string>();
	return html.replace(/_r_[0-9a-z]+_/g, (id) => {
		const name = ids.get(id) ?? `_r_${ids.size}n_`;
		ids.set(id, name);
		return name;
	});
}

/** What was found while exploring one item. */
export interface Findings extends Exploration {
	/** Most controls tried in one state, and the most there were. */
	tried: number;
	total: number;
	/** The page in each state, for the accessibility rules. */
	pages: Set<string>;
}

/** How to put an item on the page. */
export interface Stage {
	/** Mount it afresh, and say where. */
	mount: () => Element;
	/** The elements that belong to it now. */
	scope: (container: Element) => Set<Element>;
	/** Set for markup without React. */
	plain?: boolean;
	/** Laws that hold for this item only. */
	laws?: readonly Law<Reading>[];
	/** State and action pairs to try. */
	steps?: number;
	/** Breaches that are known and accepted. */
	exceptions?: readonly Exception[];
}

/**
 * Explore one item with everything it offers. Needs the test clock.
 * @param stage - How to put it on the page
 * @returns What was covered, and the laws broken
 */
export async function exploreItem(stage: Stage): Promise<Findings> {
	const logged: string[] = [];
	const { exceptions = [] } = stage;
	/** Messages that were excused. Taken out one by one, so that another message in the same step still counts. */
	const excusedLogs = new Map<string, { law: string; why: string }>();
	const log = (...parts: unknown[]) => {
		if (TEST_ADVICE.test(String(parts[0]))) return;
		const text = brief(parts);
		const known = exceptions.find(({ law, seen }) => law === NEVER_WARNS && seen.test(text));
		if (known) excusedLogs.set(known.why, { law: known.law, why: known.why });
		else logged.push(text);
	};
	const spies = [vi.spyOn(console, "error").mockImplementation(log), vi.spyOn(console, "warn").mockImplementation(log)];
	const onError = (event: ErrorEvent) => log(event.error ?? event.message);
	// There is nowhere to go in a test page: links and forms only have to be usable.
	const stay = (event: Event) => event.preventDefault();
	window.addEventListener("error", onError);
	window.addEventListener("click", stayOnLinks);
	window.addEventListener("submit", stay);
	const pages = new Set<string>();
	let most = { tried: 0, total: 0 };
	// The same every time, since a changing one would be state that the key can't see.
	vi.spyOn(Math, "random").mockReturnValue(0.42);
	
	document.body.removeAttribute("style");
	document.documentElement.removeAttribute("style");
	const mount = (): { container: Element; subject: Subject<Reading> } => {
		vi.setSystemTime(NOW);
		window.sessionStorage.clear();
		window.localStorage.clear();
		const container = stage.mount();
		const user = userEvent.setup({ pointerEventsCheck: 0, delay: null });
		const scope = () => stage.scope(container);
		const press = (key: string): Action => ({ name: `press ${key}`, run: async () => {
			// user-event walks an empty selection through the page's text, and can crash there.
			const selection = document.getSelection();
			if (selection?.isCollapsed && !takesText(document.activeElement)) selection.removeAllRanges();
			await user.keyboard(SPELLING[key] ?? `{${key}}`);
		} });
		const actions = (): Action[] => {
			const elements = scope();
			const { tried, total } = controlsIn(elements);
			if (tried.length > most.tried || total > most.total) most = { tried: Math.max(most.tried, tried.length), total: Math.max(most.total, total) };
			const menus = [...elements].filter((element) => handles(element, "onContextMenu") && isReachable(element));
			if (tried.length === 0 && menus.length === 0) return [];
			const active = document.activeElement === document.body ? null : document.activeElement;
			return [
				...menus.map((element, index): Action => ({ name: `right-click area ${index + 1}`, run: () => user.pointer({ keys: "[MouseRight]", target: element }) })),
				...tried.flatMap(({ name, element, hovers }): Action[] => [
					{ name: `click ${name}`, run: () => (takesText(element) && element.matches(":disabled, [readonly]") ? clickLocked(element) : user.click(element)) },
					...(hovers ? [{ name: `point at ${name}`, run: () => user.hover(element) }] : []),
				]),
				...[...ANYWHERE, ...(active ? ON_FOCUS.filter((key) => !active.matches(NO_CARET) || !/Home|End/.test(key)) : []), ...(takesText(active) ? ON_TEXT : [])].map(press),
			];
		};
		const read = (): Reading => {
			const elements = scope();
			const controls = controlsIn(elements).tried;
			const active = document.activeElement;
			// Either it says it is modal, or it hides the rest of the page from screen readers.
			const modal = openModal();
			const covered = document.querySelector("[data-aria-hidden=true], [data-base-ui-inert]") !== null && document.querySelector(`:is(${LAYER}):not([data-state=closed])`) !== null;
			const inFront = active !== null && (modal ? isInFrontOf(modal, active) : active.closest(`:is(${LAYER}):not([data-aria-hidden=true] *)`) !== null);
			const isDisabled = (element: Element) => element.closest(":disabled, [aria-disabled=true], [data-disabled]:not([data-disabled=false])") !== null;
			return {
				focus: active === null || active === document.body ? "body" : pathName(active),
				focusInside: active !== null && elements.has(active),
				facts: factsOf(elements),
				values: valuesOf(elements),
				onLink: active?.closest("a[href]") !== null,
				focusable: controls.filter(({ element }) => element.matches("button, input, textarea, select, [tabindex]") && !isDisabled(element)).map(({ name }) => name),
				busy: vi.getTimerCount() > 0,
				layers: [...document.querySelectorAll(LAYER)].filter((layer) => elements.has(layer) && !container.contains(layer) && layer.getAttribute("data-state") !== "closed").length,
				modal: !modal && !covered ? "none" : inFront ? "has focus" : "lost focus",
				wrong: contradictions(),
				logged: logged.splice(0),
				disabled: controls.filter(({ element }) => isDisabled(element)).map(({ name }) => name),
			};
		};
		return { container, subject: { actions, read, takeCalls: () => [] } };
	};

	try {
		const result = await explore(mount, [...universalLaws(true), ...(stage.laws ?? [])], {
			steps: stage.steps ?? STEPS,
			collect: true,
			excuse: ({ law, steps, detail }) => exceptions.find((entry) => entry.law === law && entry.seen.test(detail) && (!entry.after || entry.after.test(steps.at(-1) ?? "")))?.why,
			plain: stage.plain,
			settle,
			onState: () => pages.add(withoutIds(document.body.innerHTML)),
			onUnmount: async () => {
				// dnd-kit goes on listening for a key after a drag is cut short. Escape ends the drag.
				document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
				await vi.advanceTimersByTimeAsync(UNMOUNT_REST);
				vi.clearAllTimers();
				// Toasts live outside React, in a list that a real page keeps until it is closed.
				toast.dismiss();
				if (stage.plain) return null;
				const left = [
					...[...document.body.children].filter((element) => element.childElementCount > 0 && !element.matches("[data-testid], style")).map(({ outerHTML }) => outerHTML.slice(0, 160)),
					document.body.getAttribute("style") && `body style ${document.body.getAttribute("style")}`,
					document.documentElement.getAttribute("style") && "a style on <html>",
				].filter(Boolean);
				document.body.removeAttribute("style");
				return left.length > 0 ? left.join(" and ") : null;
			},
		});
		return { ...result, excused: [...result.excused, ...excusedLogs.values()], ...most, pages };
	} finally {
		for (const spy of spies) spy.mockRestore();
		window.removeEventListener("error", onError);
		window.removeEventListener("click", stayOnLinks);
		window.removeEventListener("submit", stay);
	}
}

/** Take control of time and of requests, so that every run is the same. */
export function startTestClock(): void {
	vi.useFakeTimers({ now: NOW, toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "requestAnimationFrame", "cancelAnimationFrame", "performance", "requestIdleCallback", "cancelIdleCallback"] });
	// Testing Library waits on a timer after each event, and only knows how to move Jest's clock.
	// Nothing answers in a test page. A request that never ends keeps every run the same.
	vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
	vi.stubGlobal("jest", { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
}

/** Give time and requests back. */
export function stopTestClock(): void {
	vi.unstubAllGlobals();
	vi.useRealTimers();
	vi.restoreAllMocks();
	cleanup();
}

/**
 * Check every state that was reached against the accessibility rules. Needs the real clock.
 * @param pages - The markup of each state
 * @returns The rules broken, each once
 */
export async function inspectStates(pages: ReadonlySet<string>): Promise<Breach[]> {
	const broken = new Map<string, Breach>();
	for (const page of pages) {
		document.body.innerHTML = page;
		for (const detail of await inspectPage()) {
			const law = `accessibility rule ${detail.split(":")[0]}`;
			if (!broken.has(law)) broken.set(law, { law, steps: [], detail });
		}
	}
	document.body.innerHTML = "";
	return [...broken.values()];
}

/** Attributes that hold a choice, a value, or whether something is open. */
const FACTS = ["aria-checked", "aria-pressed", "aria-expanded", "aria-selected", "aria-valuenow", "aria-current", "open"];

/**
 * Read what a component holds, without how it looks or where focus is.
 * @param elements - Its elements
 * @returns Equal text when nothing was chosen, typed, opened or written
 */
function factsOf(elements: ReadonlySet<Element>): string {
	return [...elements]
		.map((element) => {
			const value = element instanceof HTMLInputElement ? `${element.checked}${element.value}` : element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement ? element.value : "";
			const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent);
			return [...FACTS.map((name) => element.getAttribute(name) ?? ""), value, ...text].join("|");
		})
		.join("\n");
}

/**
 * Read only the values and choices of a component.
 * @param elements - Its elements
 * @returns Equal text when nothing was chosen or typed
 */
function valuesOf(elements: ReadonlySet<Element>): string {
	const controls = [...elements].filter((element) => !element.closest(LAYER) && element.matches("input, textarea, select, [contenteditable], [aria-checked], [aria-valuenow]"));
	return controls
		.map((element) => {
			const value = element instanceof HTMLInputElement ? `${element.checked}${element.value}` : element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement ? element.value : element.textContent;
			return [element.getAttribute("aria-checked"), element.getAttribute("aria-valuenow"), value].join("|");
		})
		.join("\n");
}

/**
 * Keep a click on a link from leaving the page.
 * @param event - The click
 */
function stayOnLinks(event: Event): void {
	if (event.target instanceof Element && event.target.closest("a[href]")) event.preventDefault();
}

/**
 * Name an element for a report.
 * @param element - The element
 * @returns Its role and its start
 */
function pathName(element: Element): string {
	return `${element.getAttribute("role") ?? element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 24)}"`;
}

/**
 * Pick the first thing that can stand for an item and shows its component.
 * @param item - The catalog item
 * @param types - Its components
 * @returns A component without props
 */
async function pickDemo(item: Item, types: readonly unknown[]): Promise<ComponentType> {
	const subjects = await subjectsOf(item);
	const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
	const marks: Forced = new Map(types.map((type) => [type, {}]));
	try {
		for (const Subject of subjects) {
			force(marks);
			try {
				await act(async () => void render(<Subject />));
				// Some components load a library when they first show. Later mounts then have it at once.
				await vi.dynamicImportSettled();
			} catch {
				continue;
			}
			cleanup();
			if (reached().size > 0) return Subject;
		}
	} finally {
		force(new Map());
		quiet.mockRestore();
		document.body.innerHTML = "";
	}
	const [first] = subjects;
	if (!first) throw new Error(`${item.name} has nothing to render`);
	return first;
}

/**
 * Prove, for a share of the catalog, that the universal laws hold in every
 * state its controls and the keyboard can reach, and that each of those
 * states follows the accessibility rules.
 * @param share - Which share, from 0
 * @param shares - How many shares there are
 */
export function proveStates(share: number, shares: number): void {
	const parts = inject("parts");
	const only = process.env.PROOF_ONLY?.split(",");
	const items = readCatalog().filter((item) => !item.platform && (!only || only.includes(item.name)));

	describe("states: the universal laws hold after every sequence of actions", () => {
		it.each(items.filter((_, index) => index % shares === share))("$name", async (item) => {
			const types = (parts[item.name] ?? []).map((name) => PUBLIC[name]);
			const write = (row: object) => {
				if (process.env.PROOF_FAULTS) appendFileSync(process.env.PROOF_FAULTS, `${JSON.stringify({ item: item.name, ...row })}\n`);
			};
			// Whether these repeat depends on how busy the computer is, so a run that happens to pass says nothing.
			const unproved = NOT_PROVED[item.name];
			if (unproved) {
				write({ why: unproved });
				record({ component: item.name, kind: "states", cases: 0, unproved });
				return;
			}
			const Demo = await pickDemo(item, types);
			startTestClock();
			const flatten = layOut(item.name);
			let found: Findings;
			try {
				let scope: Scope | undefined;
				found = await exploreItem({
					mount: () => render(<Demo />).container,
					scope: (container) => elementsOf(container, (scope ??= scopeOf(container, types))),
					laws: ITEM_LAWS[item.name],
					exceptions: EXCEPTIONS[item.name],
				});
			} catch (error) {
				write({ error: brief([error instanceof Error ? error.message : error]).slice(0, 300), full: error instanceof Error ? error.message.slice(0, 1500) : "" });
				throw error;
			} finally {
				flatten();
				stopTestClock();
			}
			const accepted = found.excused;
			const broken = [...found.broken, ...(await inspectStates(found.pages))];
			const { states, steps, complete, depth, tried, total } = found;
			write({ states, steps, complete, depth: complete ? null : depth, tried, total, broken });
			expect(broken).toEqual([]);
			record({ component: item.name, kind: "states", cases: steps, states, ...(complete ? {} : { depth }), tried, total, ...(accepted.length > 0 ? { accepted } : {}) });
		}, 300_000);
	});

	const owners = inject("owners");
	const off = items.flatMap((item) =>
		(["disabled", "readOnly"] as const).flatMap((option) => {
			const axis = (owners[item.name] ?? []).find(({ prop }) => prop === option);
			const names = axis?.targets.map(({ name }) => name) ?? [];
			const main = parts[item.name]?.[0];
			// The part that takes the option: the item itself where it can.
			const part = main !== undefined && names.includes(main) ? main : names[0];
			return axis && part && !NOT_PROVED[item.name] ? [{ item, option, axis, part, name: `${item.name} ${option}` }] : [];
		}),
	);
	describe("off: a component that is switched off never changes", () => {
		it.each(off.filter((_, index) => index % shares === share))("$name", async ({ item, option, axis, part }) => {
			const types = (parts[item.name] ?? []).map((name) => PUBLIC[name]);
			const Demo = await pickDemo(item, types);
			const forced = toForced([axis], [true]);
			const why = OFF_EXCEPTIONS[`${item.name} ${option}`];
			// Even then, what it holds must stay the same.
			const law = offLaw(why ? "readOnly" : option);
			startTestClock();
			const flatten = layOut(item.name);
			let used = false;
			try {
				const { broken, excused, states, steps, complete, depth } = await exploreItem({
					mount: () => {
						force(forced);
						const { container } = render(<Demo />);
						used ||= reached().size > 0;
						return container;
					},
					// Options are forced on to the first one.
					scope: (container) => elementsOf(container, { type: PUBLIC[part], nth: 0 }),
					laws: [law],
					steps: OFF_STEPS,
					exceptions: [...(EXCEPTIONS[item.name] ?? []), ...(OFF_BREACHES[`${item.name} ${option}`] ?? [])],
				});
				if (process.env.PROOF_FAULTS) appendFileSync(process.env.PROOF_FAULTS, `${JSON.stringify({ item: item.name, off: option, states, steps, broken })}\n`);
				expect(used, `the demo never uses ${item.name}`).toBe(true);
				expect(broken).toEqual([]);
				record({ component: item.name, kind: "off", option, cases: steps, states, ...(complete ? {} : { depth }), ...(why || excused.length > 0 ? { accepted: [...(why ? [{ law: law.name, why }] : []), ...excused] } : {}) });
			} finally {
				force(new Map());
				flatten();
				stopTestClock();
			}
		}, 300_000);
	});
}
