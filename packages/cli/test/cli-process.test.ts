/**
 * Runs the CLI from source as a real process, for what only a process shows:
 * exit codes, flag validation, pipes and whether it ends at all. The package
 * manager is a stub on PATH, so nothing is installed.
 */
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const CLI = fileURLToPath(new URL("../src/index.ts", import.meta.url));
const TSX = import.meta.resolve("tsx");

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-cli-process-"));
	const bin = path.join(tmpDir, "bin");
	fs.mkdirSync(bin);
	fs.writeFileSync(path.join(bin, "npm"), "#!/bin/sh\nexit ${NPM_STUB_CODE:-0}\n", { mode: 0o755 });
	fs.mkdirSync(path.join(tmpDir, "app"));
	write("package.json", JSON.stringify({ dependencies: { next: "^16", react: "^19", tailwindcss: "^4" } }));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

function write(rel: string, content: string): void {
	const file = path.join(tmpDir, rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
}

interface Run {
	code: number | null;
	output: string;
}

/** Run a command. `answer` is typed at the install prompt, and stdin stays open after it. */
function hex(args: string[], options: { env?: Record<string, string>; answer?: string; closeStdout?: boolean } = {}): Promise<Run> {
	return new Promise((resolve) => {
		const child = spawn(process.execPath, ["--import", TSX, CLI, ...args], {
			cwd: tmpDir,
			env: { ...process.env, PATH: `${path.join(tmpDir, "bin")}${path.delimiter}${process.env.PATH}`, ...options.env },
		});
		let output = "";
		child.stdout.on("data", (chunk) => {
			output += chunk;
			if (options.closeStdout) child.stdout.destroy();
			if (options.answer && String(chunk).includes("[Y/n]")) child.stdin.write(options.answer);
		});
		child.stderr.on("data", (chunk) => {
			output += chunk;
		});
		// Every child is killed in the end, so a hang fails instead of leaking.
		const timer = setTimeout(() => child.kill("SIGKILL"), 15_000);
		child.on("exit", () => clearTimeout(timer));
		child.on("close", (code) => resolve({ code, output }));
		if (options.answer === undefined) child.stdin.end();
	});
}

describe("hex as a process", { timeout: 30_000 }, () => {
	it.each(["n\n", "y\n"])("ends after the heavy-dependency prompt is answered with %j", async (answer) => {
		const run = await hex(["add", "use-ai-chat"], { answer });
		expect(run.output).toContain("[Y/n]");
		expect(run.code).toBe(0);
	});

	it.each([
		["add", ["add", "separator"]],
		["add, heavy dependency", ["add", "use-ai-chat", "--yes"]],
		["init", ["init"]],
		["init, native", ["init", "--platform", "native"]],
		["init, html", ["init", "--platform", "html"]],
		["recipe add", ["recipe", "add", "auth-form"]],
	])("%s exits 1 when the install fails", async (_, args) => {
		const run = await hex(args, { env: { NPM_STUB_CODE: "1" } });
		expect(run.output).toContain("exited with code 1");
		expect(run.code).toBe(1);
	});

	it("migrate exits 1 when the install fails", async () => {
		write("components.json", "{}");
		write("components/ui/button.tsx", "// shadcn");
		const run = await hex(["migrate", "--yes"], { env: { NPM_STUB_CODE: "1" } });
		expect(run.output).toContain("exited with code 1");
		expect(run.output).not.toContain("added");
		expect(run.code).toBe(1);
	});

	it.each([
		["--mode", ["theme", "edit", "--token", "primary=1 2% 3%", "--mode", "dakr"]],
		["--format", ["theme", "init", "--format", "scss", "--out", "t.scss"]],
	])("refuses a wrong %s", async (flag, args) => {
		const run = await hex(args);
		expect(run.output).toContain(flag);
		expect(run.output).toContain("Allowed choices are");
		expect(run.code).toBe(1);
	});

	it("creates the folder for map --out", async () => {
		const run = await hex(["map", "landing page", "--out", "nope/x.json"]);
		expect(run.code).toBe(0);
		expect(fs.existsSync(path.join(tmpDir, "nope/x.json"))).toBe(true);
	});

	it("prints one line for an unexpected error, and the stack with HEX_DEBUG", async () => {
		// A folder where the stylesheet should be makes the read fail.
		const args = ["theme", "edit", "--file", "app", "--token", "primary=1 2% 3%"];
		const run = await hex(args);
		expect(run.code).toBe(1);
		expect(run.output).toMatch(/^Error: EISDIR.*\n$/);
		expect((await hex(args, { env: { HEX_DEBUG: "1" } })).output).toContain("    at ");
	});

	it("ends quietly when the reader closes the pipe", async () => {
		const run = await hex(["list"], { closeStdout: true });
		expect(run.output).not.toContain("EPIPE");
		expect(run.code).toBe(0);
	});
});
