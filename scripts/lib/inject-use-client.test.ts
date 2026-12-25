import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { test } from "node:test";

const SCRIPTS = path.resolve(import.meta.dirname, "../../packages/components/scripts");

test("inject-use-client marks client files once and fails on a missing one", (t) => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "inject-use-client-"));
	t.after(() => fs.rmSync(root, { recursive: true }));
	// The script works on the package it sits in, so give it a small one.
	for (const file of ["_client-patterns.mjs", "inject-use-client.mjs"]) {
		fs.mkdirSync(path.join(root, "scripts"), { recursive: true });
		fs.copyFileSync(path.join(SCRIPTS, file), path.join(root, "scripts", file));
	}
	fs.mkdirSync(path.join(root, "src/primitives/toggle"), { recursive: true });
	fs.writeFileSync(path.join(root, "src/primitives/toggle/toggle.tsx"), "useState();\n");
	fs.mkdirSync(path.join(root, "dist"));
	const index = path.join(root, "dist/index.js");
	const toggle = path.join(root, "dist/toggle.js");
	fs.writeFileSync(index, "export {};\n");
	fs.writeFileSync(toggle, 'export const label = "é";\n');

	const run = () => spawnSync(process.execPath, [path.join(root, "scripts/inject-use-client.mjs")]).status;
	assert.equal(run(), 0);
	assert.equal(run(), 0);
	// It only re-exports, and each file carries its own directive.
	assert.equal(fs.readFileSync(index, "utf8"), 'export {};\n');
	assert.equal(fs.readFileSync(toggle, "utf8"), '"use client";\nexport const label = "é";\n');

	fs.rmSync(toggle);
	assert.equal(run(), 1);
});
