/**
 * Prove the catalog: run every proof on the shipped code and write a report
 * with one row for each item. See `packages/components/test/proofs`.
 *
 * Usage:
 *   pnpm prove                       every item, before a release (about 10 minutes)
 *   pnpm prove dialog native-select  some items
 *   pnpm prove --changed [base] --part 1/4   one of four equal parts of those, to run side by side
 *   pnpm prove --changed [base]      items that changed since a branch, for a pull request (20 at most)
 */
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { affectedBy, HAND_PROOFS, readPlan } from "./lib/proof-plan.js";
import { type Item, markdown, parseProof, type Proof, rowOf } from "./lib/proof-report.js";

const REPO = path.resolve(import.meta.dirname, "..");
const ITEMS = path.join(REPO, "registry/items");

/** Most items to prove for one pull request. The whole catalog takes far longer than the five minutes a CI job gets. */
const MOST_CHANGED = 20;

const catalog = readdirSync(ITEMS)
	.sort()
	.map((file): Item => JSON.parse(readFileSync(path.join(ITEMS, file), "utf8")));

const args = process.argv.slice(2);
const at = args.indexOf("--part");
const [part = 1, parts = 1] = at < 0 ? [] : args.splice(at, 2)[1]?.split("/").map(Number) ?? [];
if (!(Number.isInteger(part) && Number.isInteger(parts) && part >= 1 && part <= parts)) {
	console.error("--part needs a number such as 1/4");
	process.exit(1);
}

/**
 * Say something that a reader of the pull request should see.
 * @param text - What to say
 */
function warn(text: string): void {
	console.error(`${process.env.GITHUB_ACTIONS ? "::warning::" : ""}${text}`);
}

/**
 * List the files that changed, work not yet committed or added included.
 * @param base - The branch to compare with
 * @returns Their paths from the root of the repo
 */
function changedFiles(base: string): string[] {
	const git = (...args: string[]) => execFileSync("git", args, { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);
	return [...git("diff", "--name-only", "--merge-base", base), ...git("ls-files", "--others", "--exclude-standard")];
}

/**
 * Choose the items to prove for a pull request, and warn about what that leaves out.
 * @param base - The branch to compare with
 * @returns Their catalog names
 */
function changedSince(base: string): string[] {
	const { own, dependents, everywhere } = affectedBy(changedFiles(base), readPlan(REPO));
	const all = [...own, ...dependents];
	const left = all.slice(MOST_CHANGED);
	// Once is enough when several parts run side by side.
	if (part === 1 && left.length > 0) warn(`${left.length} of ${all.length} items that this changes are not proved here, because only ${MOST_CHANGED} fit in a pull request's check. Run \`pnpm prove\` before a release. Left out: ${left.slice(0, 30).join(", ")}${left.length > 30 ? ", …" : ""}`);
	if (part === 1 && everywhere.length > 0) warn(`These files can change any item, and only a full \`pnpm prove\` covers that. A sample is proved instead: ${everywhere.join(", ")}`);
	const kept = all.slice(0, MOST_CHANGED);
	return kept.filter((_, index) => index % parts === part - 1);
}

/**
 * List the commands for the hand-written proofs of some items.
 * @param names - Catalog names
 * @returns Arguments for vitest, one list for each test file
 */
function handProofs(names: readonly string[]): string[][] {
	const files = new Map<string, Set<string>>();
	for (const name of names) {
		const proof = HAND_PROOFS[name];
		if (proof) files.set(proof.file, (files.get(proof.file) ?? new Set()).add(proof.tests ?? ""));
	}
	return [...files].map(([file, tests]) => [`test/proofs/${file}`, ...(tests.has("") ? [] : ["-t", `^(?:${[...tests].join("|")})`])]);
}

const changed = args[0] === "--changed";
const only = changed ? changedSince(args[1] ?? "origin/main") : args;
const unknown = only.filter((name) => !catalog.some((item) => item.name === name));
if (unknown.length > 0) {
	console.error(`Not in the catalog: ${unknown.join(", ")}`);
	process.exit(1);
}
if (changed && only.length === 0) {
	console.error("No item changed in this part, so there is nothing to prove.");
	process.exit(0);
}
const chosen = only.length > 0 ? catalog.filter(({ name }) => only.includes(name)) : catalog;
// If this run is cut short, an old report must not pass for its result.
for (const file of ["proof-report.json", "proof-report.md"]) rmSync(path.join(REPO, file), { force: true });
const scratch = mkdtempSync(path.join(tmpdir(), "prove-"));
const lines = path.join(scratch, "proofs.jsonl");
const env = { ...process.env, PROOFS: "1", PROOF_REPORT: lines, ...(only.length > 0 ? { PROOF_ONLY: only.join(",") } : {}) };
const run = (folder: string, command: string[]) =>
	new Promise<boolean>((resolve) => {
		const child = spawn("pnpm", ["exec", ...command], { cwd: path.join(REPO, "packages", folder), env, stdio: "inherit" });
		child.on("error", () => resolve(false));
		child.on("close", (code) => resolve(code === 0));
	});

console.error(`Proving ${chosen.length} items…`);
const vitest = (...rest: string[]) => run("components", ["vitest", "run", ...rest]);
// Native runs on one core, so it fits beside the others.
const passed = await Promise.all([
	!chosen.some(({ platform }) => platform !== "native") || vitest(only.length > 0 ? "test/proofs/catalog" : "test/proofs"),
	// The whole folder has these already.
	...(only.length > 0 ? handProofs(only).map((rest) => vitest(...rest)) : []),
	!chosen.some(({ platform }) => platform === "native") || run("native", ["jest", "-c", "jest.proofs.config.cjs"]),
]);

const proofs: Proof[] = existsSync(lines) ? readFileSync(lines, "utf8").split("\n").filter(Boolean).map(parseProof) : [];
rmSync(scratch, { recursive: true });
const rows = chosen.map((item) => rowOf(item, proofs.filter(({ component }) => component === item.name)));
// "Not proved" with a stated reason is a result. A failed or missing proof is not.
const incomplete = rows.filter((row) => row.incomplete);
const failed = passed.includes(false) || incomplete.length > 0;
writeFileSync(path.join(REPO, "proof-report.json"), `${JSON.stringify({ failed, rows }, null, "\t")}\n`);
const report = markdown(rows, failed);
writeFileSync(path.join(REPO, "proof-report.md"), report);
// Shown on the page of the CI run.
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
for (const { name, notes } of incomplete) console.error(`No full result for ${name}: ${notes.join("; ")}`);
console.error(report.split("\n").find((line) => line.startsWith(`${rows.length} items`)));
if (failed) process.exit(1);
