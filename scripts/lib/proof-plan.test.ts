import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { affectedBy, HAND_PROOFS, NOT_RENDERED, readPlan } from "./proof-plan.js";

const REPO = path.resolve(import.meta.dirname, "../..");
const PROOFS = path.join(REPO, "packages/components/test/proofs");
const SAMPLE = ["button", "dialog", "html-tabs", "native-select"];
const plan = readPlan(REPO);
const sources = execFileSync("git", ["ls-files", "packages/components/src", "packages/motion/src", "packages/native/src", "packages/html/src"], { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);
const affected = (...files: string[]) => affectedBy(files, plan);

test("a change to an item's own source always proves that item", () => {
	const reached = new Set(sources.flatMap((file) => affected(file).own));
	assert.deepEqual(plan.catalog.map(({ name }) => name).filter((name) => !reached.has(name)), []);
});

test("only tests and lists of exports are skipped", () => {
	const skipped = sources.filter((file) => affected(file).own.length + affected(file).dependents.length + affected(file).everywhere.length === 0);
	assert.deepEqual(skipped.filter((file) => !NOT_RENDERED.test(file)), []);
	for (const file of skipped.filter((name) => !/\.(?:test\.tsx?|d\.ts)$/.test(name))) {
		const code = readFileSync(path.join(REPO, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
		assert.doesNotMatch(code, /\bfunction\b|=>/, `${file} has code of its own`);
	}
});

test("a file of the motion timeline proves its own item, not the web's timeline", () => {
	for (const [file, item] of [["Track", "track"], ["Clip", "clip"], ["Scene", "scene"], ["Timeline", "motion-timeline"]]) {
		assert.deepEqual(affected(`packages/motion/src/timeline/${file}.tsx`).own, [item]);
	}
	assert.ok(affected("packages/motion/src/engine/clock.ts").dependents.includes("clip"));
});

test("items built from a changed part are found, also when only their demo shows it", () => {
	const { own, dependents } = affected("packages/components/src/components/command/command.tsx");
	assert.ok(own.includes("command"));
	assert.ok(dependents.includes("combobox"));
	assert.ok(affected("packages/components/src/_shared/date-popover.tsx").dependents.includes("date-range-picker"));
	const native = affected("packages/native/src/primitives/text/text.tsx").dependents;
	for (const name of ["native-button", "native-tabs", "native-select"]) assert.ok(native.includes(name), name);
});

test("what is behind every item is warned about, and proves the sample", () => {
	for (const file of ["pnpm-lock.yaml", "tsconfig.base.json", "packages/tokens/src/index.ts", "packages/components/src/a-new-helper.ts"]) {
		assert.deepEqual(affected(file), { own: SAMPLE, dependents: [], everywhere: [file] });
	}
	assert.deepEqual(affected("packages/native/babel.config.cjs").own, SAMPLE);
	const both = affected("packages/components/src/primitives/input/input.tsx", "packages/components/test/proofs/catalog/laws.ts");
	assert.deepEqual(both.own.slice(0, 5), [...SAMPLE, "input"]);
	assert.deepEqual(affected("README.md"), { own: [], dependents: [], everywhere: [] });
});

test("every hand-written proof is listed, in the file that has it", () => {
	const written = readdirSync(PROOFS)
		.filter((file) => file.includes(".test."))
		.flatMap((file) => [...readFileSync(path.join(PROOFS, file), "utf8").matchAll(/component: "([^"]+)"|readsRight\("([^"]+)"/g)].map(([, a, b]) => `${a ?? b} ${file}`));
	assert.deepEqual([...new Set(written)].sort(), Object.entries(HAND_PROOFS).map(([name, { file }]) => `${name} ${file}`).sort());
});

test("the name of each hand-written proof selects a test that vitest has", () => {
	const listed = execFileSync("pnpm", ["exec", "vitest", "list", "test/proofs/math.test.ts"], { cwd: path.join(REPO, "packages/components"), encoding: "utf8", env: { ...process.env, PROOFS: "1" } });
	const names = listed.split("\n").map((line) => line.replace(/^\S+ > /, ""));
	const missing = Object.entries(HAND_PROOFS).filter(([, { tests }]) => tests !== undefined && !names.some((name) => name.startsWith(tests)));
	assert.deepEqual(missing, []);
});
