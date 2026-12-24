/**
 * Prove the catalog: run every proof on the shipped code and write a report
 * with one row for each item. See `packages/components/test/proofs`.
 *
 * Usage:
 *   pnpm prove                       every item, before a release (about 10 minutes)
 *   pnpm prove dialog native-select  some items
 *   pnpm prove --changed [base]      items whose source changed since a branch, for a pull request
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const REPO = path.resolve(import.meta.dirname, "..");
const ITEMS = path.join(REPO, "registry/items");

/** Most items to prove for one pull request, to stay within the five minutes a CI job gets. */
const MOST_CHANGED = 40;

/** The parts of a registry item read here. */
interface Item {
	name: string;
	platform?: string;
	props?: { name: string; type: string; enumValues?: string[] }[];
}

/** One finished proof, as the tests write it. */
interface Proof {
	component: string;
	kind: "options" | "examples" | "states" | "solver" | "inputs" | "off";
	option?: string;
	cases: number;
	states?: number;
	depth?: number;
	unproved?: string;
	accepted?: { law: string; why: string }[];
	tried?: number;
	total?: number;
	silent?: string[];
}

/** One item in the report. */
interface Row {
	name: string;
	platform: string;
	verdict: "proved" | "proved up to a limit" | "not proved";
	options: number;
	states: number;
	steps: number;
	notes: string[];
}

const catalog = readdirSync(ITEMS)
	.sort()
	.map((file): Item => JSON.parse(readFileSync(path.join(ITEMS, file), "utf8")));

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
 * Find the items whose own source changed, work not yet committed included.
 * @param base - The branch to compare with
 * @returns Their catalog names
 */
function changedSince(base: string): string[] {
	const files = execFileSync("git", ["diff", "--name-only", "--merge-base", base], { cwd: REPO, encoding: "utf8" }).split("\n");
	const named = files.flatMap((file) => {
		const [, pack, name] = /^packages\/(components|motion|native)\/src\/[^/]+\/([^/]+)\//.exec(file) ?? [];
		const html = /^packages\/html\/src\/([^/]+)\//.exec(file)?.[1];
		if (html) return [`html-${html}`];
		if (!name) return [];
		return pack === "native" ? [`native-${name}`] : [name, `html-${name}`];
	});
	// Proving every item that uses a shared file would take as long as the whole catalog.
	const shared = files.filter((file) => /^packages\/(components|motion|native)\/src\/(lib|hooks|_shared)\//.test(file) && !file.includes(".test."));
	if (shared.length > 0) console.error(`Shared code changed too. Only a full \`pnpm prove\` covers every item that uses it: ${shared.join(", ")}`);
	return catalog.map(({ name }) => name).filter((name) => named.includes(name));
}

/**
 * Turn an item's proofs into one row.
 * @param item - The item
 * @param proofs - What was proved about it
 * @returns The row
 */
function rowOf(item: Item, proofs: readonly Proof[]): Row {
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
	for (const { law, why } of states?.accepted ?? []) notes.push(`exception to "${law}": ${why}`);
	for (const { kind, cases } of proofs) {
		if (kind === "inputs") notes.push(`${cases.toLocaleString("en-US")} inputs of its calculations`);
		if (kind === "solver") notes.push(`${cases} laws of its calculations, for all inputs, with a solver`);
	}
	const silent = proofs.flatMap((proof) => proof.silent ?? []);
	if (silent.length > 0) notes.push(`no visible effect in the demo: ${[...new Set(silent)].join(", ")}`);
	const off = proofs.filter(({ kind }) => kind === "off");
	// Only a component's own option. A part's, such as `Item.disabled`, is covered by the states of the demo.
	const switches = platform === "html" ? [] : [...new Set((item.props ?? []).filter(({ name, type }) => type === "boolean" && (name === "disabled" || (name === "readOnly" && platform === "web"))).map(({ name }) => name))];
	const untested = states?.unproved ? [] : switches.filter((name) => !off.some(({ option }) => option === name));
	for (const { option, cases, accepted } of off) notes.push(cases === 0 ? `\`${option}\`: leaves nothing to use` : `\`${option}\`: ${cases} actions changed nothing${accepted?.[0] ? ` it holds (${accepted[0].why})` : ""}`);
	if (untested.length > 0) notes.push(`no result with ${untested.map((name) => `\`${name}\``).join(" or ")} set`);
	const limited = states?.depth !== undefined || (states?.tried ?? 0) < (states?.total ?? 0) || (states?.accepted?.length ?? 0) > 0 || off.some(({ depth, accepted }) => depth !== undefined || accepted !== undefined);
	return {
		name: item.name,
		platform,
		verdict: missing || untested.length > 0 || !states || states.unproved ? "not proved" : limited ? "proved up to a limit" : "proved",
		options,
		states: states?.states ?? 0,
		steps: states?.cases ?? 0,
		notes,
	};
}

/**
 * Write the report for people.
 * @param rows - One row for each item
 * @returns Markdown
 */
function markdown(rows: readonly Row[]): string {
	const sum = (pick: (row: Row) => number) => rows.reduce((all, row) => all + pick(row), 0).toLocaleString("en-US");
	const count = (verdict: Row["verdict"]) => rows.filter((row) => row.verdict === verdict).length;
	return [
		"# Proof report",
		"",
		`${rows.length} items: ${count("proved")} proved, ${count("proved up to a limit")} proved up to a limit, ${count("not proved")} not proved.`,
		`${sum(({ options }) => options)} option combinations and ${sum(({ steps }) => steps)} actions in ${sum(({ states }) => states)} states were checked.`,
		"",
		"**What is proved.** Every combination of an item's on/off and fixed-choice options renders without an error and follows the accessibility rules. After every sequence of clicks and keys, the laws in `test/proofs/catalog/laws.ts` and `packages/native/test/proofs/laws.ts` hold. With `disabled` or `readOnly` set, no action changes what a component holds.",
		"",
		"**For which inputs.** The item's own demo, with its options forced on. *Proved* means no new state was left to visit. *Up to a limit* names the longest sequence that was covered in full, or the controls that were left out.",
		"",
		"**What is assumed.** The browser, React, Radix, Base UI and other libraries are correct. jsdom and Jest stand in for the browser and the phone, without layout or CSS. One second passes after each action.",
		"",
		"| Item | For | Result | Options | States | Actions | Notes |",
		"| --- | --- | --- | --- | --- | --- | --- |",
		...rows.map(({ name, platform, verdict, options, states, steps, notes }) => `| ${name} | ${platform} | ${verdict} | ${options} | ${states} | ${steps} | ${notes.join("; ").replaceAll("|", "\\|")} |`),
		"",
	].join("\n");
}

const args = process.argv.slice(2);
const changed = args[0] === "--changed";
const only = changed ? changedSince(args[1] ?? "origin/main") : args;
const unknown = only.filter((name) => !catalog.some((item) => item.name === name));
if (unknown.length > 0) {
	console.error(`Not in the catalog: ${unknown.join(", ")}`);
	process.exit(1);
}
if (changed && only.length === 0) {
	console.error("No item changed, so there is nothing to prove.");
	process.exit(0);
}
if (changed && only.length > MOST_CHANGED) {
	console.error(`${process.env.GITHUB_ACTIONS ? "::warning::" : ""}Not proved: ${only.length} items changed, more than the ${MOST_CHANGED} that fit in a pull request's check. Run \`pnpm prove\` before merging.`);
	process.exit(0);
}
const chosen = only.length > 0 ? catalog.filter(({ name }) => only.includes(name)) : catalog;
const scratch = mkdtempSync(path.join(tmpdir(), "prove-"));
const lines = path.join(scratch, "proofs.jsonl");
const env = { ...process.env, PROOFS: "1", PROOF_REPORT: lines, ...(only.length > 0 ? { PROOF_ONLY: only.join(",") } : {}) };
const run = (folder: string, command: string[]) => spawnSync("pnpm", ["exec", ...command], { cwd: path.join(REPO, "packages", folder), env, stdio: "inherit" }).status === 0;

console.error(`Proving ${chosen.length} items…`);
const passed = [
	// Every item's own tests, and for the whole catalog also the calculations.
	!chosen.some(({ platform }) => platform !== "native") || run("components", ["vitest", "run", only.length > 0 ? "test/proofs/catalog" : "test/proofs"]),
	!chosen.some(({ platform }) => platform === "native") || run("native", ["jest", "-c", "jest.proofs.config.cjs"]),
];

const proofs: Proof[] = existsSync(lines) ? readFileSync(lines, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
rmSync(scratch, { recursive: true });
const rows = chosen.map((item) => rowOf(item, proofs.filter(({ component }) => component === item.name)));
writeFileSync(path.join(REPO, "proof-report.json"), `${JSON.stringify(rows, null, "\t")}\n`);
writeFileSync(path.join(REPO, "proof-report.md"), markdown(rows));
console.error(markdown(rows).split("\n")[2]);
// "Not proved" with a stated reason is a result. A failed or missing proof is not.
if (passed.includes(false)) process.exit(1);
