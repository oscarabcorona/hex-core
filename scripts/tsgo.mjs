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
const res = spawnSync(process.execPath, [tsc, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(res.status ?? 1);
