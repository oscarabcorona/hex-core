/**
 * Theme lookup assertions. Runs as a standalone node script; same contract as
 * resolver.test.ts: output on stderr, exit 0 = pass, 1 = fail.
 */
import { getTheme } from "./theme-loader.js";

const failures: string[] = [];

if (getTheme("default")?.name !== "default") failures.push("getTheme(default) did not return the default theme");
// Names every plain object inherits must read as unknown themes.
for (const name of ["constructor", "__proto__", "toString", "zzz"]) {
	if (getTheme(name) !== undefined) failures.push(`getTheme(${name}) returned something, expected undefined`);
}

if (failures.length > 0) {
	console.error(`theme-loader: ${failures.length} failure(s)`);
	for (const f of failures) console.error(`  - ${f}`);
	process.exit(1);
}
console.error("theme-loader: all cases passed");
