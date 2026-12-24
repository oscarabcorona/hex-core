import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFlags } from "./a11y-flags.js";

test("no arguments give the default audit", () => {
	assert.deepEqual(parseFlags([]), {
		dryRun: false,
		open: false,
		slugs: null,
		failOn: ["critical", "serious"],
	});
});

test("known flags are read, with the `--` pnpm passes through", () => {
	const flags = parseFlags(["--", "--dry-run", "--open", "--slug", "button", "--slug", "card"]);
	assert.equal(flags.dryRun, true);
	assert.equal(flags.open, true);
	assert.deepEqual(flags.slugs, ["button", "card"]);
});

test("a mistyped flag, a stray word or a missing slug is an error", () => {
	assert.throws(() => parseFlags(["--slugs", "button"]), /--slugs/);
	assert.throws(() => parseFlags(["button"]), /button/);
	assert.throws(() => parseFlags(["--slug"]), /--slug/);
});
