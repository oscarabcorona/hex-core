import { appendFileSync } from "node:fs";
import { act, cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { prerender } from "react-dom/static";
import { describe, expect, inject, it, vi } from "vitest";
import { record } from "../record.js";
import { brief, inspectPage, TEST_ADVICE } from "./page.js";
import { force, type Forced, reached } from "./inject.js";
import { compileExample, type Item, PUBLIC, readCatalog, subjectsOf } from "./items.js";
import { layOut } from "./layout.js";
import type { Axis } from "./owners.js";

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

/** Options that exist only beside a certain value of another. Left out otherwise, as the types demand. */
const ONLY_WITH: Readonly<Record<string, { prop: string; needs: string; value: string }>> = {
	// Many open at once can always all close, so `collapsible` belongs to `type="single"`.
	accordion: { prop: "collapsible", needs: "type", value: "single" },
};

/** Faults in a library we build on, by item. Nothing else is excused. */
const LIBRARY_FAULTS: Readonly<Record<string, { seen: RegExp; why: string }>> = {
	// react-resizable-panels works out the sizes, and so `aria-valuenow`, only once scripts run.
	resizable: {
		seen: /^before scripts: aria-required-attr: <div aria-orientation="\w+".*role="separator"/,
		why: "react-resizable-panels gives the handle its value only once scripts run",
	},
};

/** Examples that show a piece of a larger page, so they can't run alone, and why. */
const FRAGMENTS: Readonly<Record<string, string>> = {
	clip: "goes inside a Timeline",
	scene: "goes inside a Timeline",
	track: "goes inside a Timeline",
	transition: "is the value of a prop",
	"use-streaming-message": "takes the chat from the page around it",
	terminal: "connects to the reader's own server",
	dnd: "has a table row without its table",
};

/** Items that run on the server only, so the browser gets finished HTML. */
const SERVER_ONLY: ReadonlySet<string> = new Set(["code-block"]);

/**
 * List every combination of an item's options.
 * @param axes - Its options
 * @returns One value per option, in the same order
 */
function combinations(axes: readonly Axis[]): (string | boolean)[][] {
	return axes.reduce<(string | boolean)[][]>((sets, { values }) => sets.flatMap((set) => values.map((value) => [...set, value])), [[]]);
}

/**
 * Say which props each component gets for one combination.
 * @param axes - The item's options
 * @param values - One value for each
 * @param cleared - An option to remove instead, even where the demo sets it
 * @returns The props by component function
 */
export function toForced(axes: readonly Axis[], values: readonly (string | boolean)[], cleared?: string): Forced {
	const forced = new Map<unknown, Record<string, string | boolean | undefined>>();
	axes.forEach(({ prop, targets }, index) => {
		const value = values[index];
		for (const { name, accepts } of targets) {
			if (value === undefined || !accepts.includes(value)) continue;
			forced.set(PUBLIC[name], { ...forced.get(PUBLIC[name]), [prop]: prop === cleared ? undefined : value });
		}
	});
	return forced;
}

/**
 * Pick what to render: the demo, plus any example that shows a component the
 * demo leaves out.
 * @param item - The catalog item
 * @param axes - Its options
 * @returns One component that shows as many of the options as possible
 */
async function pickSubject(item: Item, axes: readonly Axis[]): Promise<ComponentType> {
	const picked: ComponentType[] = [];
	const covered = new Set<number>();
	const forced = toForced(axes, axes.map(({ values }) => values[0] ?? ""));
	for (const Subject of await subjectsOf(item)) {
		force(forced);
		try {
			if (SERVER_ONLY.has(item.name)) await prerender(<Subject />);
			else await act(async () => void render(<Subject />));
		} catch {
			// An example may need data the reader has. The demo must render: it is picked below either way.
		}
		const types = reached();
		cleanup();
		const news = axes.flatMap(({ targets }, index) =>
			!covered.has(index) && targets.some(({ name }) => types.has(PUBLIC[name])) ? [index] : [],
		);
		if (picked.length > 0 && news.length === 0) continue;
		picked.push(Subject);
		for (const index of news) covered.add(index);
	}
	if (picked.length === 0) throw new Error(`${item.name} has no demo and no example that renders`);
	return () => picked.map((Subject, index) => <Subject key={index} />);
}

/**
 * Prove, for a share of the catalog, that every documented example a reader
 * can paste renders without an error and follows the accessibility rules.
 * Examples that need the reader's own data are counted, not claimed.
 * @param share - Which share, from 0
 * @param shares - How many shares there are
 */
function proveExamples(share: number, shares: number): void {
	const only = process.env.PROOF_ONLY?.split(",");
	const items = readCatalog().filter((item) => !item.platform && (!only || only.includes(item.name)));

	describe("examples: every one that stands on its own renders cleanly", () => {
		it.each(items.filter((_, index) => index % shares === share))("$name", async (item) => {
			if (SERVER_ONLY.has(item.name)) {
				record({ component: item.name, kind: "examples", cases: 0, total: item.examples?.length ?? 0, what: "it runs on the server only" });
				return;
			}
			const faults: string[] = [];
			let cases = 0;
			for (const { title, code } of item.examples ?? []) {
				const before = faults.length;
				const logged = vi.spyOn(console, "error").mockImplementation(() => {});
				try {
					const Example = compileExample(code);
					await act(async () => void render(<Example />));
					await settle();
					cases += 1;
					faults.push(...(await inspectPage()).map((text) => `${title}: ${text}`));
					faults.push(...logged.mock.calls.filter(([first]) => !TEST_ADVICE.test(String(first))).map((call) => `${title}: ${brief(call)}`));
				} catch (error) {
					// A name the reader supplies, or a fragment of a larger file.
					if (!(error instanceof ReferenceError || error instanceof SyntaxError)) faults.push(`${title}: throws ${brief([error])}`);
				}
				logged.mockRestore();
				if (FRAGMENTS[item.name] && faults.length > before) {
					faults.length = before;
					cases = Math.max(0, cases - 1);
				}
				cleanup();
				document.body.innerHTML = "";
			}
			if (process.env.PROOF_FAULTS) appendFileSync(process.env.PROOF_FAULTS, `${JSON.stringify({ item: item.name, examples: cases, of: item.examples?.length ?? 0, faults })}\n`);
			expect(faults).toEqual([]);
			record({ component: item.name, kind: "examples", cases, total: item.examples?.length ?? 0, what: FRAGMENTS[item.name] && `one ${FRAGMENTS[item.name]}` });
		}, 120_000);
	});
}

/**
 * Prove, for a share of the catalog, that every combination of options
 * renders without an error or a React warning, follows the accessibility
 * rules, and gives the same page from the server as in the browser.
 * @param share - Which share, from 0
 * @param shares - How many shares there are
 */
export function proveOptions(share: number, shares: number): void {
	proveExamples(share, shares);
	const owners = inject("owners");
	const only = process.env.PROOF_ONLY?.split(",");
	const items = readCatalog().filter((item) => !item.platform && (!only || only.includes(item.name)));

	describe("options: every combination renders cleanly", () => {
		it.each(items.filter((_, index) => index % shares === share))("$name", async (item) => {
			const axes = owners[item.name] ?? [];
			const faults = new Map<string, { count: number; first: string }>();
			const seen = new Set<unknown>();
			let excused: string | undefined;
			const logged = vi.spyOn(console, "error").mockImplementation(() => {});
			const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
			const sets = combinations(axes);
			const rule = ONLY_WITH[item.name];
			const Subject = await pickSubject(item, axes);
			const flatten = layOut(item.name);
			logged.mockClear();
			warned.mockClear();
			const pages = new Map<string, string>();
			for (const values of sets) {
				const label = axes.map(({ prop }, index) => `${prop}=${values[index]}`).join(" ");
				const fault = (text: string) => {
					if (LIBRARY_FAULTS[item.name]?.seen.test(text)) {
						excused = LIBRARY_FAULTS[item.name]?.why;
						return;
					}
					const known = faults.get(text);
					if (known) known.count += 1;
					else faults.set(text, { count: 1, first: label });
				};
				const drain = (where: string) => {
					for (const call of [...logged.mock.calls, ...warned.mock.calls]) {
						if (!TEST_ADVICE.test(String(call[0]))) fault(`${where}: ${brief(call)}`);
					}
					logged.mockClear();
					warned.mockClear();
				};
				const inspect = async (where: string) => {
					for (const text of await inspectPage()) fault(`${where}: ${text}`);
				};
				const applies = !rule || values[axes.findIndex(({ prop }) => prop === rule.needs)] === rule.value;
				const forced = toForced(axes, values, applies ? undefined : rule?.prop);
				try {
					force(forced);
					if (SERVER_ONLY.has(item.name)) {
						document.body.innerHTML = await new Response((await prerender(<Subject />)).prelude).text();
					} else {
						await act(async () => void render(<Subject />));
						await settle();
					}
					for (const type of reached()) seen.add(type);
					pages.set(values.join("|"), document.documentElement.outerHTML.replace(/_r_[0-9a-z]+_/g, "id"));
					await inspect("axe");
					drain("render");
				} catch (error) {
					fault(`throws: ${brief([error])}`);
				}
				cleanup();
				document.body.innerHTML = "";
				drain("unmount");
				if (SERVER_ONLY.has(item.name)) continue;
				try {
					force(forced);
					const host = document.createElement("div");
					const { prelude } = await prerender(<Subject />);
					host.innerHTML = await new Response(prelude).text();
					document.body.append(host);
					await inspect("before scripts");
					force(forced);
					const root = await act(async () => hydrateRoot(host, <Subject />, { onRecoverableError: (error) => fault(`hydrate: ${brief([error])}`) }));
					await settle();
					await act(async () => root.unmount());
					drain("hydrate");
				} catch (error) {
					fault(`server: ${brief([error])}`);
				}
				document.body.innerHTML = "";
			}
			force(new Map());
			flatten();
			logged.mockRestore();
			warned.mockRestore();

			const unused = axes.filter(({ targets }) => !targets.some(({ name }) => seen.has(PUBLIC[name]))).map(({ prop }) => prop);
			/** Options that never change the page on their own, whatever the others are. */
			const silent = axes
				.filter((_, index) =>
					sets.every((values) => {
						const base = values.with(index, axes[index]?.values[0] ?? "");
						return pages.get(values.join("|")) === pages.get(base.join("|"));
					}),
				)
				.map(({ prop }) => prop)
				.filter((prop) => !unused.includes(prop));
			const report = process.env.PROOF_FAULTS;
			if (report) {
				const row = { item: item.name, cases: sets.length, unused, silent, faults: [...faults].map(([text, rest]) => ({ text, ...rest })) };
				appendFileSync(report, `${JSON.stringify(row)}\n`);
			}
			expect([...faults].map(([text, { count, first }]) => `${text} (${count} of ${sets.length}, first with ${first || "no options"})`)).toEqual([]);
			expect(unused, "options no demo element takes").toEqual([]);
			record({ component: item.name, kind: "options", cases: sets.length, silent, ...(excused ? { accepted: [{ law: "every combination follows the accessibility rules", why: excused }] } : {}) });
		}, 1_200_000);
	});
}
