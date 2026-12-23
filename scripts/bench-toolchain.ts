import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Measure the build and test lanes so a toolchain change is judged by numbers.
 *
 * Usage: `pnpm bench:toolchain <label> [--runs 3] [--only build,test,typecheck,rss]`
 *
 * Each lane runs `--runs` times through Turbo with `--force` (no cache), and
 * the median wall time plus per-task durations from Turbo's run summary are
 * written to `.claude/research/toolchain-bench/<label>.json`. The test lane
 * uses `--only` so it times the tests themselves, not the build they depend
 * on. `pnpm bench:toolchain --report` renders every recorded label as one
 * Markdown table, one column per label in the order they were recorded.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, ".claude/research/toolchain-bench");
const RUNS_DIR = path.join(ROOT, ".turbo/runs");

/** One lane's measurements: median wall time and per-task medians, in ms. */
interface LaneResult {
	/** Median wall time across runs. */
	wallMs: number;
	/** Every run's wall time, in order. */
	runsMs: number[];
	/** Median duration per Turbo task id. */
	tasksMs: Record<string, number>;
}

/** Everything recorded under one label. */
interface BenchResult {
	label: string;
	recordedAt: string;
	commit: string;
	machine: string;
	node: string;
	lanes: Partial<Record<LaneName, LaneResult>>;
	/** Peak resident memory of the components build, in MB. */
	componentsBuildRssMb?: number;
	/** Warm (fully cached) build wall time, in ms. */
	warmBuildMs?: number;
}

type LaneName = "build" | "test" | "typecheck";

/** Turbo's `--summarize` JSON, narrowed to the fields read here. */
interface TurboSummary {
	tasks: { taskId: string; execution?: { startTime: number; endTime: number; exitCode: number } }[];
}

const LANES: Record<LaneName, string[]> = {
	build: ["turbo", "build", "--force", "--summarize"],
	test: ["turbo", "test", "--force", "--only", "--summarize"],
	typecheck: ["turbo", "typecheck", "--force", "--only", "--summarize"],
};

/**
 * Median of a non-empty list.
 * @param values - Numbers to reduce
 * @returns The middle value (lower middle for even lengths)
 */
function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}

/**
 * Run a command from the repo root, streaming its output, and fail loudly.
 * @param cmd - Executable
 * @param args - Arguments
 * @returns Wall time in ms
 */
function run(cmd: string, args: string[]): number {
	const start = performance.now();
	const res = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, CI: "1" } });
	if (res.status !== 0) throw new Error(`${cmd} ${args.join(" ")} exited ${res.status}`);
	return performance.now() - start;
}

/**
 * Read the newest Turbo run summary written after `since`.
 * @param since - Epoch ms; summaries older than this are ignored
 * @returns Per-task durations in ms
 */
function readTurboTasks(since: number): Record<string, number> {
	const files = fs
		.readdirSync(RUNS_DIR)
		.map((f) => path.join(RUNS_DIR, f))
		.filter((f) => fs.statSync(f).mtimeMs >= since)
		.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
	const newest = files[0];
	if (!newest) throw new Error("No Turbo run summary found; was --summarize passed?");
	const summary = JSON.parse(fs.readFileSync(newest, "utf8")) as TurboSummary;
	const out: Record<string, number> = {};
	for (const t of summary.tasks) {
		if (t.execution) out[t.taskId] = t.execution.endTime - t.execution.startTime;
	}
	return out;
}

/**
 * Time one lane `runs` times.
 * @param lane - Which lane
 * @param runs - Repetitions
 * @returns Median wall and per-task times
 */
function benchLane(lane: LaneName, runs: number): LaneResult {
	const runsMs: number[] = [];
	const perTask: Record<string, number[]> = {};
	for (let i = 0; i < runs; i++) {
		process.stdout.write(`\n[bench] ${lane} run ${i + 1}/${runs}\n`);
		const since = Date.now();
		runsMs.push(run("pnpm", LANES[lane]));
		for (const [id, ms] of Object.entries(readTurboTasks(since))) (perTask[id] ??= []).push(ms);
	}
	const tasksMs = Object.fromEntries(Object.entries(perTask).map(([id, v]) => [id, median(v)]));
	return { wallMs: median(runsMs), runsMs, tasksMs };
}

/**
 * Peak RSS of the components build (`/usr/bin/time -l` on macOS, `-v` on Linux).
 * @returns Megabytes, or undefined when the platform tool is unavailable
 */
function componentsRssMb(): number | undefined {
	const mac = os.platform() === "darwin";
	const res = spawnSync(
		"/usr/bin/time",
		[mac ? "-l" : "-v", "pnpm", "--filter", "@hex-core/components", "build"],
		{ cwd: ROOT, encoding: "utf8" },
	);
	if (res.status !== 0) return undefined;
	const m = mac
		? /(\d+)\s+maximum resident set size/.exec(res.stderr)
		: /Maximum resident set size \(kbytes\): (\d+)/.exec(res.stderr);
	if (!m?.[1]) return undefined;
	const n = Number(m[1]);
	return Math.round(mac ? n / 1024 / 1024 : n / 1024);
}

/**
 * Render all recorded labels as a Markdown table.
 * @returns The table text
 */
function report(): string {
	const results = fs
		.readdirSync(OUT_DIR)
		.filter((f) => f.endsWith(".json"))
		.map((f) => JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), "utf8")) as BenchResult)
		.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
	const s = (ms: number | undefined): string => (ms === undefined ? "—" : `${(ms / 1000).toFixed(1)}s`);
	const head = `| Metric | ${results.map((r) => `${r.label} (${r.commit})`).join(" | ")} |`;
	const sep = `| --- | ${results.map(() => "---").join(" | ")} |`;
	const rows: string[] = [];
	for (const lane of Object.keys(LANES) as LaneName[]) {
		rows.push(`| **${lane}** (median wall) | ${results.map((r) => s(r.lanes[lane]?.wallMs)).join(" | ")} |`);
	}
	rows.push(`| warm build (cache hit) | ${results.map((r) => s(r.warmBuildMs)).join(" | ")} |`);
	rows.push(
		`| components build peak RSS | ${results.map((r) => (r.componentsBuildRssMb ? `${r.componentsBuildRssMb} MB` : "—")).join(" | ")} |`,
	);
	const taskIds = new Set<string>();
	for (const r of results) for (const l of Object.values(r.lanes)) for (const id of Object.keys(l.tasksMs)) taskIds.add(id);
	for (const id of [...taskIds].sort()) {
		// Root tasks (`//#build:barrels`) belong to whichever lane recorded them,
		// so look the id up across lanes rather than parsing the lane from it.
		const cell = (r: BenchResult): number | undefined =>
			Object.values(r.lanes).find((l) => id in l.tasksMs)?.tasksMs[id];
		rows.push(`| ${id} | ${results.map((r) => s(cell(r))).join(" | ")} |`);
	}
	const env = results[0] ? `\n\n${results[0].machine}, Node ${results[0].node}, medians of ${results[0].lanes.build?.runsMs.length ?? "?"} runs.` : "";
	return [head, sep, ...rows].join("\n") + env + "\n";
}

/**
 * Read an earlier result for the same label, so a partial `--only` run adds
 * to it instead of replacing it. Reads directly rather than checking first,
 * so the file can't change between the check and the read.
 * @param file - Path of the label's JSON result.
 * @returns The earlier result, or undefined when there is none.
 */
function readPrevious(file: string): BenchResult | undefined {
	try {
		return JSON.parse(fs.readFileSync(file, "utf8")) as BenchResult;
	} catch (err) {
		if (err instanceof Error && "code" in err && err.code === "ENOENT") return undefined;
		throw err;
	}
}

/** Entry point. */
function main(): void {
	const args = process.argv.slice(2);
	fs.mkdirSync(OUT_DIR, { recursive: true });
	if (args.includes("--report")) {
		const md = report();
		fs.writeFileSync(path.join(OUT_DIR, "REPORT.md"), md);
		process.stdout.write(md);
		return;
	}
	const label = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a) && !a.includes(","));
	if (!label) throw new Error("Usage: bench-toolchain <label> [--runs N] [--only build,test,typecheck,rss]");
	const runsIdx = args.indexOf("--runs");
	const runs = runsIdx >= 0 ? Number(args[runsIdx + 1]) : 3;
	const onlyIdx = args.indexOf("--only");
	const only = new Set(onlyIdx >= 0 ? (args[onlyIdx + 1] ?? "").split(",") : ["build", "test", "typecheck", "rss"]);

	const commit = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
	const file = path.join(OUT_DIR, `${label}.json`);
	const prev = readPrevious(file);
	const result: BenchResult = prev ?? {
		label,
		recordedAt: new Date().toISOString(),
		commit,
		machine: `${os.cpus()[0]?.model ?? "unknown"} x${os.cpus().length}, ${Math.round(os.totalmem() / 2 ** 30)} GB`,
		node: process.version,
		lanes: {},
	};
	result.commit = commit;

	if (only.has("build")) {
		result.lanes.build = benchLane("build", runs);
		result.warmBuildMs = run("pnpm", ["turbo", "build"]);
	}
	if (only.has("test")) result.lanes.test = benchLane("test", runs);
	if (only.has("typecheck")) result.lanes.typecheck = benchLane("typecheck", runs);
	if (only.has("rss")) result.componentsBuildRssMb = componentsRssMb();

	fs.writeFileSync(file, `${JSON.stringify(result, null, "\t")}\n`);
	process.stdout.write(`\n[bench] wrote ${path.relative(ROOT, file)}\n`);
}

main();
