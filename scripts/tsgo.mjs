#!/usr/bin/env node
/**
 * Run the TypeScript 7 (Go) compiler with the given arguments.
 *
 * TypeScript 7 is installed beside TypeScript 6 under the alias
 * `@typescript/native` (the name typescript-eslint looks for). Both packages
 * ship a bin called `tsc`, so which one `tsc` resolves to depends on the
 * bin-linking order. This wrapper names the compiler explicitly instead.
 * TypeScript 6 stays the `typescript` package because typescript-eslint and
 * Next.js need its JS API, which TypeScript 7 no longer ships.
 * @example
 * // package.json
 * "typecheck": "node ../../scripts/tsgo.mjs --noEmit"
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import * as path from "node:path";
import process from "node:process";

const require = createRequire(import.meta.url);
const tsc = path.join(path.dirname(require.resolve("@typescript/native/package.json")), "bin/tsc");
const args = [tsc, ...process.argv.slice(2)];

// Become the compiler rather than wrap it, as TypeScript 7's own launcher
// does, so a signal (vitest stopping its watch-mode checker) reaches it
// instead of leaving it running. Node versions without execve fall back to
// a child process.
if (process.platform !== "win32" && typeof process.execve === "function") {
	process.execve(process.execPath, [process.execPath, ...args], process.env);
}
const res = spawnSync(process.execPath, args, { stdio: "inherit" });
if (res.error) process.stderr.write(`tsgo: ${res.error.message}\n`);
process.exit(res.status ?? 1);
