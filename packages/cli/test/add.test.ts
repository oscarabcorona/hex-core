import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addComponents } from "../src/commands/add.js";
import { _resetAliasCacheForTests } from "../src/lib/resolve-alias.js";

let tmpDir: string;
let originalCwd: string;
let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	originalCwd = process.cwd();
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-add-test-"));
	process.chdir(tmpDir);
	_resetAliasCacheForTests();
	// Skeleton hex.config.json so add doesn't need to walk to the real one.
	fs.writeFileSync(
		path.join(tmpDir, "hex.config.json"),
		JSON.stringify({ aliases: { components: "@/components", lib: "@/lib" } }),
	);
	logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
	process.chdir(originalCwd);
	fs.rmSync(tmpDir, { recursive: true, force: true });
	logSpy.mockRestore();
	_resetAliasCacheForTests();
});

/**
 * Uses the real registry (resolved by findRegistryDir) and the real `button`
 * + `input` items. The shared lib/utils.ts they both reference is what we're
 * exercising — the registry contract guarantees these items always ship it.
 */
describe("addComponents — shared lib file behavior", () => {
	it("first add writes lib files alongside the component", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(true);
		expect(fs.existsSync(path.join(tmpDir, "lib/utils.ts"))).toBe(true);
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("Write: lib/utils.ts");
	});

	it("second add silently skips existing lib files — no `Skip: lib/...` log line", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		logSpy.mockClear();
		await addComponents(["input"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toMatch(/Skip: lib\/utils\.ts/);
		// The component file IS written in the second pass
		expect(fs.existsSync(path.join(tmpDir, "components/ui/input.tsx"))).toBe(true);
	});

	it("preserves the existing lib/utils.ts content on the silent skip", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		// Tamper with the file to simulate a user customization
		const customized = "// custom marker\nexport const cn = () => 'custom';\n";
		fs.writeFileSync(path.join(tmpDir, "lib/utils.ts"), customized);
		await addComponents(["input"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.readFileSync(path.join(tmpDir, "lib/utils.ts"), "utf-8")).toBe(customized);
	});

	it("--overwrite replaces the named component, and keeps lib files and dependencies", async () => {
		const add = (overwrite: boolean) => addComponents(["date-picker"], { yes: false, overwrite, deps: true, install: false });
		await add(false);
		const read = (file: string) => fs.readFileSync(path.join(tmpDir, file), "utf-8");
		for (const file of ["lib/utils.ts", "components/ui/popover.tsx", "components/ui/date-picker.tsx"]) {
			fs.writeFileSync(path.join(tmpDir, file), "// mine\n");
		}
		logSpy.mockClear();
		await add(true);
		expect(read("lib/utils.ts")).toBe("// mine\n");
		expect(logSpy.mock.calls.flat().join("\n")).toMatch(/Kept .*lib\/utils\.ts.*delete it/);
		expect(read("components/ui/popover.tsx")).toBe("// mine\n");
		expect(read("components/ui/date-picker.tsx")).toContain("DatePicker");
		expect(logSpy.mock.calls.flat().join("\n")).toContain("popover.tsx (kept, add popover by name to overwrite it)");
	});

	it.each([
		["kanban", "dnd"],
		["reasoning", "collapsible"],
	])("--overwrite of %s keeps %s, which it ships without declaring", async (slug, dep) => {
		await addComponents([slug], { yes: false, overwrite: false, deps: true, install: false });
		const file = path.join(tmpDir, `components/ui/${dep}.tsx`);
		fs.writeFileSync(file, "// mine\n");
		logSpy.mockClear();
		await addComponents([slug], { yes: false, overwrite: true, deps: true, install: false });
		expect(fs.readFileSync(file, "utf-8")).toBe("// mine\n");
		const output = logSpy.mock.calls.flat().join("\n");
		expect(output).toContain(`Write: components/ui/${slug}.tsx`);
		expect(output).toContain(`add ${dep} by name to overwrite it`);
	});

	it("--overwrite replaces a dependency that is named too", async () => {
		await addComponents(["date-picker"], { yes: false, overwrite: false, deps: true, install: false });
		const popover = path.join(tmpDir, "components/ui/popover.tsx");
		fs.writeFileSync(popover, "// mine\n");
		await addComponents(["date-picker", "popover"], { yes: false, overwrite: true, deps: true, install: false });
		expect(fs.readFileSync(popover, "utf-8")).toContain("PopoverContent");
	});

	it("a first install reports each file once and skips none", async () => {
		await addComponents(["date-picker"], { yes: false, overwrite: false, deps: true, install: false });
		const lines = logSpy.mock.calls.flat().join("\n").split("\n");
		expect(lines.filter((line) => line.includes("Skip:"))).toEqual([]);
		expect(lines.filter((line) => line.includes("components/ui/button.tsx"))).toHaveLength(1);
	});


});

/**
 * Heavy-peer aggregation across multiple components in a single `hex add`
 * invocation. Uses the real `terminal` (xterm peer), `diagram` (mermaid),
 * and the audio-* pair (shared wavesurfer.js peer) to exercise the
 * dedupe + requiredBy accumulation path. Runs with `install: false` so
 * the prompt+install branch isn't reached — the manual-install branch
 * prints all the same data the prompt would.
 */
describe("addComponents — heavy peer aggregation", () => {
	it("collects a single heavy peer from one component (--no-install path)", async () => {
		await addComponents(["terminal"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("heavy peer dependencies were skipped");
		expect(stdout).toContain("@xterm/xterm@^5.5.0");
		expect(stdout).toContain("~150 KB gzip");
		// And the component source still landed.
		expect(fs.existsSync(path.join(tmpDir, "components/ui/terminal.tsx"))).toBe(true);
	});

	it("dedupes shared heavy peer across multiple components (audio-player + audio-waveform → one wavesurfer.js entry)", async () => {
		await addComponents(["audio-player", "audio-waveform"], {
			yes: false,
			overwrite: false,
			deps: false,
			install: false,
		});
		const stdout = logSpy.mock.calls.flat().join("\n");
		// One line in the bullet list (carries the "~50 KB gzip" tag) PLUS
		// the line in the "Run yourself: …" install command. Filter the
		// disclosure list to the size-tagged bullet.
		const disclosureLines = stdout
			.split("\n")
			.filter((line) => line.includes("wavesurfer.js") && line.includes("KB gzip"));
		expect(disclosureLines).toHaveLength(1);
		expect(disclosureLines[0]).toContain("~50 KB gzip");
	});

	it("aggregates DIFFERENT heavy peers across components (terminal + diagram → xterm + mermaid)", async () => {
		await addComponents(["terminal", "diagram"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("@xterm/xterm@^5.5.0");
		expect(stdout).toContain("mermaid@^13.0.0");
		// Manual install command lists both peers.
		expect(stdout).toMatch(/Run yourself: \w+ (?:add|install) .*@xterm\/xterm.*mermaid/);
	});

	it("does NOT prompt or print heavy-peer messages for components without a heavy peer", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toContain("heavy peer dependencies");
		expect(stdout).not.toContain("Install now?");
	});

	it("hex add sonner prints a Toaster mount reminder at the end", async () => {
		await addComponents(["sonner"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("Next steps:");
		expect(stdout).toContain("<Toaster />");
		expect(stdout).toContain("@/components/ui/sonner");
		expect(stdout).toMatch(/app\/layout\.tsx/);
	});

	it("hex add of a component WITHOUT a hint does not print Next steps", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toContain("Next steps:");
	});

	it("component files keep the loud `use --overwrite` hint", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		logSpy.mockClear();
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toMatch(/Skip: components\/ui\/button\.tsx \(already exists, use --overwrite\)/);
	});
});

describe("addComponents — onboarding nudges", () => {
	it("prints the `Related primitives` line for `hex add card`", async () => {
		await addComponents(["card"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("Related primitives you might want next:");
		// `card`'s schema lists button/separator/container/stack — at least one must surface.
		expect(stdout).toMatch(/hex add .*\b(button|separator|container|stack)\b/);
	});

	it("does NOT include slugs that are already in this run", async () => {
		await addComponents(["card", "button", "separator"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		const line = stdout.split("\n").find((l) => l.startsWith("  hex add "));
		// Even if the related line prints, button/separator are this-run — must not echo back.
		if (line) {
			const slugs = line.trim().split(" ");
			expect(slugs).not.toContain("button");
			expect(slugs).not.toContain("separator");
		}
	});

	it("prints the layout-pack nudge when ≥3 primitives install without any layout primitive", async () => {
		await addComponents(["button", "input", "label"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toMatch(/no layout primitives/);
		expect(stdout).toContain("hex add --pack layout");
	});

	it("does NOT print the layout-pack nudge when at least one layout primitive is in the run", async () => {
		await addComponents(["button", "input", "stack"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toContain("hex add --pack layout");
	});

	it("does NOT print the layout-pack nudge when a layout primitive is already on disk", async () => {
		// Pre-stage a stack.tsx so the consumer "has layout" before this run.
		fs.mkdirSync(path.join(tmpDir, "components/ui"), { recursive: true });
		fs.writeFileSync(path.join(tmpDir, "components/ui/stack.tsx"), "export const Stack = null;");
		await addComponents(["button", "input", "label"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toContain("hex add --pack layout");
	});

	it("does NOT print the layout-pack nudge for a single-component run (< 3 primitives)", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).not.toContain("hex add --pack layout");
	});
});

/**
 * Alias-aware write-path resolution. The @hex-core/cli@0.4.0 reviewer
 * found components landing in `<cwd>/components/ui/` regardless of
 * `tsconfig.json#paths` or `--src-dir` Next.js layout. These tests
 * lock in the fix for v0.5.0.
 */
describe("addComponents — alias-aware write paths", () => {
	it("writes to <cwd>/components/ui when no src/ layout exists (regression baseline)", async () => {
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(true);
		expect(fs.existsSync(path.join(tmpDir, "src/components/ui/button.tsx"))).toBe(false);
	});

	it("writes to src/components/ui when src/ layout is detected (no tsconfig)", async () => {
		fs.mkdirSync(path.join(tmpDir, "src/app"), { recursive: true });
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.existsSync(path.join(tmpDir, "src/components/ui/button.tsx"))).toBe(true);
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(false);
		expect(fs.existsSync(path.join(tmpDir, "src/lib/utils.ts"))).toBe(true);
	});

	it("writes to src/components/ui when tsconfig maps `@/*` to ./src/*", async () => {
		fs.writeFileSync(
			path.join(tmpDir, "tsconfig.json"),
			JSON.stringify({ compilerOptions: { paths: { "@/*": ["./src/*"] } } }),
		);
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.existsSync(path.join(tmpDir, "src/components/ui/button.tsx"))).toBe(true);
	});

	it("writes to app/components when tsconfig maps `@/*` to ./app/*", async () => {
		fs.writeFileSync(
			path.join(tmpDir, "tsconfig.json"),
			JSON.stringify({ compilerOptions: { paths: { "@/*": ["./app/*"] } } }),
		);
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		expect(fs.existsSync(path.join(tmpDir, "app/components/ui/button.tsx"))).toBe(true);
	});

	it("logs the resolved path, not the raw registry path", async () => {
		fs.mkdirSync(path.join(tmpDir, "src/app"), { recursive: true });
		await addComponents(["button"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("src/components/ui/button.tsx");
	});
});

/**
 * --dry-run gates every disk-mutating call. Output mirrors a real run
 * so users can preview exactly what would happen.
 */
describe("addComponents — --dry-run", () => {
	it("does not write any files to disk", async () => {
		await addComponents(["button"], {
			yes: false,
			overwrite: false,
			deps: false,
			install: false,
			dryRun: true,
		});
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(false);
		expect(fs.existsSync(path.join(tmpDir, "lib/utils.ts"))).toBe(false);
	});

	it("logs `Would write:` for each file that would be written", async () => {
		await addComponents(["button"], {
			yes: false,
			overwrite: false,
			deps: false,
			install: false,
			dryRun: true,
		});
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toMatch(/Would write:.*button\.tsx/);
		expect(stdout).toContain("Dry-run summary:");
	});
});

/**
 * --from <manifest> reads a `hex.components.json`-style file and uses
 * its `components` array as the install queue. Mixing positional args
 * with --from is an error.
 */
describe("addComponents — --from manifest", () => {
	it("reads the manifest's components array and installs them", async () => {
		fs.writeFileSync(
			path.join(tmpDir, "hex.components.json"),
			JSON.stringify({ components: ["button", "input"] }),
		);
		await addComponents([], {
			yes: false,
			overwrite: false,
			deps: false,
			install: false,
			from: "hex.components.json",
		});
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(true);
		expect(fs.existsSync(path.join(tmpDir, "components/ui/input.tsx"))).toBe(true);
	});

	it("errors on a malformed manifest", async () => {
		fs.writeFileSync(path.join(tmpDir, "bad.json"), JSON.stringify({ wrong: true }));
		const exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: string | number | null | undefined) => {
			throw new Error(`process.exit(${code ?? 0})`);
		}) as never);
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			await expect(
				addComponents([], {
					yes: false,
					overwrite: false,
					deps: false,
					install: false,
					from: "bad.json",
				}),
			).rejects.toThrow(/exit/);
			expect(errSpy.mock.calls.flat().join("\n")).toContain("malformed");
		} finally {
			exitSpy.mockRestore();
			errSpy.mockRestore();
		}
	});

	it("errors when both positional args and --from are provided", async () => {
		fs.writeFileSync(
			path.join(tmpDir, "hex.components.json"),
			JSON.stringify({ components: ["button"] }),
		);
		const exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: string | number | null | undefined) => {
			throw new Error(`process.exit(${code ?? 0})`);
		}) as never);
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			await expect(
				addComponents(["button"], {
					yes: false,
					overwrite: false,
					deps: false,
					install: false,
					from: "hex.components.json",
				}),
			).rejects.toThrow(/exit/);
			expect(errSpy.mock.calls.flat().join("\n")).toMatch(/either positional component names or --from/);
		} finally {
			exitSpy.mockRestore();
			errSpy.mockRestore();
		}
	});
});

/**
 * --from also accepts a `hex.map.json` application map (as written by
 * `hex map --out`) — its `install.components` closure seeds the queue.
 */
describe("addComponents — --from hex.map.json", () => {
	it("installs the map's install.components closure", async () => {
		const { buildApplicationMap, stableStringifyMap } = await import("@hex-core/payload");
		const map = buildApplicationMap("landing page");
		fs.writeFileSync(path.join(tmpDir, "hex.map.json"), `${stableStringifyMap(map)}\n`);
		await addComponents([], {
			yes: false,
			overwrite: false,
			deps: false,
			install: false,
			from: "hex.map.json",
		});
		expect(fs.existsSync(path.join(tmpDir, "components/ui/marketing-hero.tsx"))).toBe(true);
	});

	it("errors on a malformed map file", async () => {
		fs.writeFileSync(path.join(tmpDir, "bad-map.json"), JSON.stringify({ screens: "nope" }));
		const exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: string | number | null | undefined) => {
			throw new Error(`process.exit(${code ?? 0})`);
		}) as never);
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			await expect(
				addComponents([], {
					yes: false,
					overwrite: false,
					deps: false,
					install: false,
					from: "bad-map.json",
				}),
			).rejects.toThrow(/exit/);
			expect(errSpy.mock.calls.flat().join("\n")).toContain("malformed");
		} finally {
			exitSpy.mockRestore();
			errSpy.mockRestore();
		}
	});
});

describe("addComponents — platform boundary", () => {
	/** Mark the temp project as React Native so `add` resolves that platform. */
	function nativeProject() {
		fs.writeFileSync(
			path.join(tmpDir, "hex.config.json"),
			JSON.stringify({ platform: "native", aliases: { components: "@/components", lib: "@/lib" } }),
		);
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ name: "fixture", dependencies: { expo: "^57.0.0", "react-native": "0.86.3" } }),
		);
	}

	/**
	 * Run `add` capturing the exit code instead of killing the test process.
	 * @param slugs - What to install
	 * @returns The exit code the command asked for, or 0 when it never exited
	 */
	async function addExpectingExit(slugs: string[]): Promise<number> {
		let code = 0;
		const exitSpy = vi.spyOn(process, "exit").mockImplementation(((c?: string | number | null) => {
			code = typeof c === "number" ? c : 0;
			return undefined as never;
		}) as never);
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			await addComponents(slugs, { yes: false, overwrite: false, deps: false, install: false });
		} finally {
			exitSpy.mockRestore();
			errSpy.mockRestore();
		}
		return code;
	}

	// Printing the reason and exiting 0 let `hex add a && hex add b` march
	// straight past a refusal, and any CI step wrapping it saw success.
	it("exits non-zero when a requested item is built for the other renderer", async () => {
		nativeProject();
		expect(await addExpectingExit(["data-table"])).toBe(1);
		expect(fs.existsSync(path.join(tmpDir, "components/ui/data-table.tsx"))).toBe(false);
	});

	it("exits non-zero for an unknown slug", async () => {
		nativeProject();
		expect(await addExpectingExit(["definitely-not-a-component"])).toBe(1);
	});

	it("exits zero for a slug that resolves on this platform", async () => {
		nativeProject();
		expect(await addExpectingExit(["button"])).toBe(0);
		expect(fs.existsSync(path.join(tmpDir, "components/ui/button.tsx"))).toBe(true);
	});

	// A web item's relatedComponents are all web slugs, so the refusal used to
	// be followed by "try `hex add pagination`" — refused for the same reason.
	it("does not suggest web components inside a native project", async () => {
		nativeProject();
		await addExpectingExit(["data-table"]);
		expect(logSpy.mock.calls.flat().join("\n")).not.toContain("pagination");
	});

	// Native items ship unprefixed, so the on-disk slug is `text` while the
	// registry name is `native-text`.
	it("does not suggest a native component that is already on disk", async () => {
		nativeProject();
		await addExpectingExit(["button"]);
		const printed = logSpy.mock.calls.flat().join("\n");
		if (fs.existsSync(path.join(tmpDir, "components/ui/text.tsx"))) {
			expect(printed).not.toContain("native-text");
		}
	});
});

describe("addComponents — existing projects", () => {
	it("warns when the installed Base UI is outside the range listbox needs", async () => {
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ dependencies: { "@base-ui/react": "^1.0.0" } }),
		);
		await addComponents(["listbox"], { yes: false, overwrite: false, deps: false, install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("@base-ui/react: you have ^1.0.0, needed ~1.10.0");
		expect(stdout).toContain('npm install "@base-ui/react@~1.10.0"');
	});

	it("gives link a safeUrl even when the project keeps its own utils.ts", async () => {
		fs.mkdirSync(path.join(tmpDir, "lib"));
		fs.writeFileSync(path.join(tmpDir, "lib/utils.ts"), "export const cn = () => '';\n");
		await addComponents(["link"], { yes: false, overwrite: false, deps: false, install: false });
		const link = fs.readFileSync(path.join(tmpDir, "components/ui/link.tsx"), "utf-8");
		expect(link).toContain('import { safeUrl } from "@/lib/safe-url";');
		expect(fs.existsSync(path.join(tmpDir, "lib/safe-url.ts"))).toBe(true);
	});
});

describe("addComponents — project config", () => {
	const OPTIONS = { yes: false, overwrite: false, deps: true, install: false } as const;
	let errSpy: ReturnType<typeof vi.spyOn>;
	let warnSpy: ReturnType<typeof vi.spyOn>;
	let exitSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
		exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
			throw new Error(`exit ${String(code)}`);
		});
	});

	afterEach(() => {
		errSpy.mockRestore();
		warnSpy.mockRestore();
		exitSpy.mockRestore();
	});

	it.each(['{"aliases":{"components":"@/ui",}}', '{"aliases":{"components":null}}'])(
		"stops on a broken hex.config.json: %s",
		async (content) => {
			fs.writeFileSync("hex.config.json", content);
			await expect(addComponents(["separator"], OPTIONS)).rejects.toThrow("exit 1");
			expect(errSpy.mock.calls.flat().join("\n")).toContain("Could not read hex.config.json");
			expect(fs.readdirSync(tmpDir)).toEqual(["hex.config.json"]);
		},
	);

	it("fails and plans no install when an alias leaves the project", async () => {
		fs.writeFileSync("hex.config.json", JSON.stringify({ aliases: { components: "../shared/components" } }));
		await expect(addComponents(["separator"], OPTIONS)).rejects.toThrow("exit 1");
		expect(errSpy.mock.calls.flat().join("\n")).toContain("path escapes project directory");
		expect(logSpy.mock.calls.flat().join("\n")).not.toContain("@radix-ui/react-separator");
		expect(fs.readdirSync(tmpDir)).toEqual(["hex.config.json"]);
	});

	it("fails when tsconfig maps `@/` to another package only", async () => {
		fs.writeFileSync("tsconfig.json", JSON.stringify({ compilerOptions: { paths: { "@/*": ["../../packages/ui/src/*"] } } }));
		await expect(addComponents(["separator"], OPTIONS)).rejects.toThrow("exit 1");
		expect(errSpy.mock.calls.flat().join("\n")).toContain("in the package that owns that folder");
		expect(fs.existsSync("components")).toBe(false);
	});

	it("writes through a `~/` alias", async () => {
		fs.writeFileSync("hex.config.json", JSON.stringify({ aliases: { components: "~/components", lib: "~/lib" } }));
		fs.writeFileSync("tsconfig.json", JSON.stringify({ compilerOptions: { paths: { "~/*": ["./src/*"] } } }));
		await addComponents(["separator"], OPTIONS);
		expect(fs.existsSync("src/components/ui/separator.tsx")).toBe(true);
		expect(fs.existsSync("src/lib/utils.ts")).toBe(true);
		expect(fs.existsSync("~")).toBe(false);
	});

	it("does not warn about internal deps that need no install", async () => {
		await addComponents(["parallax", "stagger", "kanban"], OPTIONS);
		expect(warnSpy.mock.calls.flat().join("\n")).not.toContain("unrecognized internal dep");
	});

	it("prints commands for the project's package manager, with ranges quoted", async () => {
		await addComponents(["use-ai-chat"], OPTIONS);
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("npm install @hex-core/components");
		expect(stdout).toContain('npm install "@ai-sdk/react@^3.0.0 || ^4.0.0"');
		expect(stdout).not.toContain("pnpm add");
	});
});
