import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { affectedBy, HAND_PROOFS, type PlanItem } from "./proof-plan.js";

const REPO = path.resolve(import.meta.dirname, "../..");
const ITEMS = path.join(REPO, "registry/items");
const catalog = readdirSync(ITEMS).map((file): PlanItem => JSON.parse(readFileSync(path.join(ITEMS, file), "utf8")));
const sources = execFileSync("git", ["ls-files", "packages/components/src", "packages/motion/src", "packages/native/src", "packages/html/src"], { cwd: REPO, encoding: "utf8" }).split("\n").filter(Boolean);

test("a change to an item's own source always proves that item", () => {
	const reached = new Set(sources.flatMap((file) => affectedBy([file], catalog).own));
	assert.deepEqual(catalog.map(({ name }) => name).filter((name) => !reached.has(name)), []);
});

test("no source file is skipped without a word", () => {
	const ignored = sources.filter((file) => {
		if (/\.(?:test\.tsx?|d\.ts)$|(?:^|\/)(?:index|schemas|types)(?:\.generated)?\.ts$/.test(file)) return false;
		const { own, dependents, everywhere } = affectedBy([file], catalog);
		return own.length + dependents.length + everywhere.length === 0;
	});
	assert.deepEqual(ignored, []);
});

test("items built from a changed part are found", () => {
	const { own, dependents } = affectedBy(["packages/components/src/components/command/command.tsx"], catalog);
	assert.ok(own.includes("command"));
	assert.ok(dependents.includes("combobox"));
	assert.ok(affectedBy(["packages/components/src/_shared/date-popover.tsx"], catalog).dependents.includes("date-range-picker"));
	assert.ok(affectedBy(["packages/motion/src/engine/clock.ts"], catalog).dependents.includes("clip"));
	assert.deepEqual(affectedBy(["pnpm-lock.yaml"], catalog).everywhere, ["pnpm-lock.yaml"]);
	const both = affectedBy(["packages/components/src/primitives/input/input.tsx", "packages/components/test/proofs/catalog/laws.ts"], catalog);
	assert.deepEqual(both.own.slice(0, 5), ["button", "dialog", "html-tabs", "native-select", "input"]);
	assert.deepEqual(affectedBy(["README.md"], catalog), { own: [], dependents: [], everywhere: [] });
});

test("every hand-written proof is listed, in the file that has it", () => {
	const folder = path.join(REPO, "packages/components/test/proofs");
	const written = readdirSync(folder)
		.filter((file) => file.includes(".test."))
		.flatMap((file) => [...readFileSync(path.join(folder, file), "utf8").matchAll(/component: "([^"]+)"|readsRight\("([^"]+)"/g)].map(([, a, b]) => `${a ?? b} ${file}`));
	assert.deepEqual([...new Set(written)].sort(), Object.entries(HAND_PROOFS).map(([name, { file }]) => `${name} ${file}`).sort());
});
