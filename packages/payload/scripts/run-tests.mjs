#!/usr/bin/env node
/**
 * Run every `src/**\/*.test.ts` script in parallel, each in its own `tsx`
 * process.
 *
 * The payload tests are standalone scripts (exit 0 = pass, 1 = fail) rather
 * than a test-runner suite. They used to run one after another through a
 * hand-kept `&&` chain, so the suite took the sum of their startup times, and
 * a new test file ran only once someone remembered to add it to the chain.
 * Here every test's output is printed as one block per test once all have
 * finished, and the run fails if any test fails or none are found. The
 * per-file `test:*` scripts stay for running one test on its own.
 */
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
// Resolved rather than looked up on PATH, so the runner behaves the same
// under `pnpm test` and a bare `node scripts/run-tests.mjs`.
const tsxCli = fileURLToPath(import.meta.resolve("tsx/cli"));
const tests = fs
	.readdirSync(path.join(root, "src"), { recursive: true })
	.filter((f) => f.endsWith(".test.ts"))
	.map((f) => path.join("src", f))
	.sort();
if (tests.length === 0) {
	process.stderr.write("No *.test.ts files found under src/\n");
	process.exit(1);
}

/**
 * Run one test script and collect its output.
 * @param {string} file - Path relative to the package root
 * @returns {Promise<{ file: string, code: number, status: string, output: string }>} The result
 */
function run(file) {
	return new Promise((resolve) => {
		const child = spawn(process.execPath, [tsxCli, file], {
			cwd: root,
			stdio: ["ignore", "pipe", "pipe"],
		});
		let output = "";
		child.stdout.on("data", (d) => (output += d));
		child.stderr.on("data", (d) => (output += d));
		child.on("error", (err) =>
			resolve({ file, code: 1, status: "failed to start", output: `${output}${err.stack ?? err}\n` }),
		);
		child.on("close", (code, signal) =>
			resolve({ file, code: code ?? 1, status: signal ? `killed by ${signal}` : `exit ${code}`, output }),
		);
	});
}

const results = await Promise.all(tests.map(run));
for (const r of results) {
	process.stderr.write(`\n── ${r.file} ${r.code === 0 ? "passed" : `FAILED (${r.status})`}\n${r.output}`);
}
const failed = results.filter((r) => r.code !== 0);
process.stderr.write(`\n${tests.length - failed.length}/${tests.length} test scripts passed\n`);
process.exit(failed.length ? 1 : 0);
