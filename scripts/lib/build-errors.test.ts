import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createBuildErrors } from "./build-errors.js";

afterEach(() => {
	process.exitCode = undefined;
});

test("a build with a reported error exits non-zero", (t) => {
	const log = t.mock.method(console, "error", () => {});
	const errors = createBuildErrors();
	errors.report("Schema validation failed for button");
	errors.finish();
	assert.equal(process.exitCode, 1);
	assert.match(String(log.mock.calls.at(-1)?.arguments[0]), /1 error\b/);
});

test("a clean build leaves the exit code alone", (t) => {
	const log = t.mock.method(console, "error", () => {});
	createBuildErrors().finish();
	assert.equal(process.exitCode, undefined);
	assert.equal(log.mock.callCount(), 0);
});
