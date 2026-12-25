/**
 * Turns the records that the proofs write into the report of `pnpm prove`.
 */
import { HAND_PROOFS, type PlanItem } from "./proof-plan.js";

/** The parts of a registry item that the report reads. */
export interface Item extends PlanItem {
	props?: { name: string; type: string; enumValues?: string[] }[];
}

/** One finished proof, as the tests write it. */
export interface Proof {
	component: string;
	kind: "options" | "examples" | "states" | "settings" | "solver" | "inputs" | "off";
	option?: string;
	cases: number;
	what?: string;
	states?: number;
	depth?: number;
	unproved?: string;
	accepted?: { law: string; why: string }[];
	tried?: number;
	total?: number;
	silent?: string[];
}

/** One item in the report. */
export interface Row {
	name: string;
	platform: string;
	verdict: "proved" | "proved up to a limit" | "not proved";
	/** Set when a proof that this item should have gave no result. */
	incomplete: boolean;
	options: number;
	states: number;
	steps: number;
	notes: string[];
}

/** What a record may hold, and as what. A name that is misspelled in a test would otherwise drop a limit from the report. */
const FIELDS: Readonly<Record<keyof Proof, "string" | "number" | "object">> = {
	component: "string",
	kind: "string",
	option: "string",
	cases: "number",
	what: "string",
	states: "number",
	depth: "number",
	unproved: "string",
	accepted: "object",
	tried: "number",
	total: "number",
	silent: "object",
};

const KINDS: ReadonlySet<unknown> = new Set<Proof["kind"]>(["options", "examples", "states", "settings", "solver", "inputs", "off"]);

/**
 * Whether a value is a record that the report understands.
 * @param value - One parsed line
 * @returns True when every field is known and has the right type
 */
function isProof(value: unknown): value is Proof {
	if (typeof value !== "object" || value === null) return false;
	const fields = new Map<string, string>(Object.entries(FIELDS));
	const right = Object.entries(value).every(([name, held]) => fields.get(name) === typeof held);
	return right && "component" in value && "cases" in value && "kind" in value && KINDS.has(value.kind);
}

/**
 * Read one line that a proof wrote.
 * @param line - The line
 * @returns The record
 * @throws When the report would not understand a part of it
 */
export function parseProof(line: string): Proof {
	const value: unknown = JSON.parse(line);
	if (!isProof(value)) throw new Error(`A proof wrote a record that the report does not know: ${line}`);
	return value;
}

/** Kinds that a component has one of. A second one would hide the first. */
const ONLY_ONE: ReadonlySet<Proof["kind"]> = new Set(["options", "examples", "states", "off"]);

const written = (count: number) => count.toLocaleString("en-US");

/**
 * Count the combinations of an item's on/off and fixed-choice options.
 * @param item - The item
 * @param item.props - Its options, as its schema lists them
 * @returns The number of combinations, at least 1
 */
function combinations({ props = [] }: Item): number {
	return props.reduce((all, { type, enumValues }) => all * (type === "boolean" ? 2 : type === "enum" ? enumValues?.length || 1 : 1), 1);
}

/**
 * Turn an item's proofs into one row.
 * @param item - The item
 * @param proofs - What was proved about it
 * @returns The row
 * @throws When two proofs claim to be the same one
 */
export function rowOf(item: Item, proofs: readonly Proof[]): Row {
	const kinds = proofs.filter(({ kind }) => ONLY_ONE.has(kind)).map(({ kind, option = "" }) => `${kind} ${option}`.trim());
	const twice = kinds.find((kind, index) => kinds.indexOf(kind) !== index);
	if (twice) throw new Error(`${item.name} has two results for "${twice}", so one would hide the other`);

	const platform = item.platform ?? "web";
	const states = proofs.find(({ kind }) => kind === "states");
	// An HTML item has no options: its one form is the first state.
	const options = platform === "html" ? (states ? 1 : 0) : (proofs.find(({ kind }) => kind === "options")?.cases ?? 0);
	const notes: string[] = [];
	const missing = options !== combinations(item);
	if (missing) notes.push(`options: ${options} of ${combinations(item)} combinations passed`);
	if (!states) notes.push("sequences of actions: no result");
	if (states && !states.unproved && states.cases === 0) notes.push("the demo has nothing to click or type in, so handlers that a page may pass are not covered");
	if (states?.unproved) notes.push(`sequences of actions: ${states.unproved}`);
	if (states?.depth !== undefined) notes.push(`every sequence of up to ${states.depth} actions`);
	if (states && (states.tried ?? 0) < (states.total ?? 0)) notes.push(`tried ${states.tried} of ${states.total} controls, the rest being alike`);
	const hand = proofs.filter(({ kind }) => kind === "settings" || kind === "inputs" || kind === "solver");
	// One test for each combination of settings writes a record each.
	const totals = new Map<string, { kind: Proof["kind"]; what?: string; cases: number }>();
	for (const { kind, what, cases } of hand) {
		const key = `${kind} ${what}`;
		totals.set(key, { kind, what, cases: cases + (totals.get(key)?.cases ?? 0) });
	}
	for (const { kind, cases, what } of totals.values()) {
		if (kind === "inputs") notes.push(`${what}: ${written(cases)} inputs, each one run`);
		if (kind === "solver") notes.push(`${what}: ${cases} laws, for all exact numbers at once, with the Z3 solver`);
		if (kind === "settings") notes.push(`${what}: ${written(cases)} checks, written by hand`);
	}
	const wanted = item.name in HAND_PROOFS ? (HAND_PROOFS[item.name]?.results ?? 1) : 0;
	const unwritten = totals.size < wanted;
	if (unwritten) notes.push(`its own hand-written proof: ${totals.size === 0 ? "no result" : `${totals.size} of ${wanted} results`}`);
	const examples = proofs.find(({ kind }) => kind === "examples");
	const noExamples = platform === "web" && !examples;
	if (noExamples) notes.push("examples: no result");
	const someExamples = examples !== undefined && examples.cases < (examples.total ?? 0);
	if (examples && someExamples) notes.push(`${examples.cases} of ${examples.total} examples run on their own (${examples.what ?? "the others need code or data from the reader"})`);
	const silent = proofs.flatMap((proof) => proof.silent ?? []);
	if (silent.length > 0) notes.push(`no visible effect in the demo: ${[...new Set(silent)].join(", ")}`);
	const off = proofs.filter(({ kind }) => kind === "off");
	// Only a component's own option. A part's, such as `Item.disabled`, is covered by the states of the demo.
	const switches = platform === "html" ? [] : [...new Set((item.props ?? []).filter(({ name, type }) => type === "boolean" && (name === "disabled" || (name === "readOnly" && platform === "web"))).map(({ name }) => name))];
	const untested = states?.unproved ? [] : switches.filter((name) => !off.some(({ option }) => option === name));
	for (const { option, cases, depth } of off) {
		notes.push(cases === 0 ? `\`${option}\`: leaves nothing to use` : `\`${option}\`: ${cases} actions changed nothing it holds${depth === undefined ? "" : `, every sequence of up to ${depth}`}`);
	}
	if (untested.length > 0) notes.push(`no result with ${untested.map((name) => `\`${name}\``).join(" or ")} set`);
	const accepted = proofs.flatMap(({ option, accepted: list = [] }) => list.map(({ law, why }) => `exception to "${law}"${option ? ` with \`${option}\`` : ""}: ${why}`));
	notes.push(...new Set(accepted));
	const limited = accepted.length > 0 || someExamples || (states?.tried ?? 0) < (states?.total ?? 0) || [states, ...off].some((proof) => proof?.depth !== undefined);
	const incomplete = missing || unwritten || noExamples || untested.length > 0 || !states;
	return {
		name: item.name,
		platform,
		verdict: incomplete || states?.unproved ? "not proved" : limited ? "proved up to a limit" : "proved",
		incomplete,
		options,
		states: states?.states ?? 0,
		steps: states?.cases ?? 0,
		notes,
	};
}

/**
 * Write the report for people.
 * @param rows - One row for each item
 * @param failed - Whether a test failed, so that the results can't be relied on
 * @returns Markdown
 */
export function markdown(rows: readonly Row[], failed: boolean): string {
	const sum = (pick: (row: Row) => number) => written(rows.reduce((all, row) => all + pick(row), 0));
	const count = (verdict: Row["verdict"]) => rows.filter((row) => row.verdict === verdict).length;
	return [
		"# Proof report",
		"",
		...(failed ? ["**RUN FAILED.** At least one proof failed or gave no result. Do not rely on the rows below.", ""] : []),
		`${rows.length} items: ${count("proved")} proved, ${count("proved up to a limit")} proved up to a limit, ${count("not proved")} not proved.`,
		`${sum(({ options }) => options)} option combinations and ${sum(({ steps }) => steps)} actions in ${sum(({ states }) => states)} states were checked.`,
		"",
		"**Options.** Every combination of an item's on/off and fixed-choice options, forced on to its demo, renders without an error and follows the accessibility rules.",
		"",
		"**Sequences.** The demo as it is written, without forced options. When it shows the component several times, the first one that has a control is explored. After every sequence of clicks and keys, the laws in `packages/components/test/proofs/catalog/laws.ts` and `packages/native/test/proofs/laws.ts` hold. *Proved* means no new state was left to visit. *Up to a limit* names the longest sequence that was covered in full, the controls or examples that were left out, or an accepted exception.",
		"",
		"**Switched off.** With `disabled` or `readOnly` forced on, the same laws hold and no action changes what the component holds.",
		"",
		"**What is assumed.** The browser, React, Radix, Base UI and other libraries are correct. jsdom and Jest stand in for the browser and the phone, without layout or CSS. One second passes after each action. Two states count as the same when the page, focus, timers and React's state agree. State nested deeper than the proof reads (4 levels on the web, 6 on native) is compared by its plain values one level further, and no deeper.",
		"",
		"| Item | For | Result | Options | States | Actions | Notes |",
		"| --- | --- | --- | --- | --- | --- | --- |",
		...rows.map(({ name, platform, verdict, options, states, steps, notes }) => `| ${name} | ${platform} | ${verdict} | ${options} | ${states} | ${steps} | ${notes.join("; ").replaceAll("|", "\\|")} |`),
		"",
	].join("\n");
}
