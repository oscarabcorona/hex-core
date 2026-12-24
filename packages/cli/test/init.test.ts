import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initProject } from "../src/commands/init.js";

let tmpDir: string;
let originalCwd: string;
let exitSpy: ReturnType<typeof vi.spyOn>;
let logSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	originalCwd = process.cwd();
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-init-test-"));
	process.chdir(tmpDir);
	exitSpy = vi.spyOn(process, "exit").mockImplementation(((code?: string | number | null | undefined) => {
		throw new Error(`process.exit(${code ?? 0})`);
	}) as never);
	logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
	errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	process.chdir(originalCwd);
	fs.rmSync(tmpDir, { recursive: true, force: true });
	exitSpy.mockRestore();
	logSpy.mockRestore();
	errSpy.mockRestore();
});

function writePkg(deps: Record<string, string>) {
	fs.writeFileSync(
		path.join(tmpDir, "package.json"),
		JSON.stringify({ name: "scratch", dependencies: deps }, null, 2),
	);
}

describe("init", () => {
	it("aborts with a clear message when tailwindcss is missing", async () => {
		writePkg({ react: "^19" });
		await expect(initProject({ theme: "default" })).rejects.toThrow(/process\.exit\(1\)/);
		const errOutput = errSpy.mock.calls.flat().join("\n");
		expect(errOutput).toMatch(/tailwindcss is not installed/);
	});

	it("v4 path: writes hex.config.json + app/globals.css with @import tailwindcss + @theme", async () => {
		writePkg({ tailwindcss: "^4" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		await initProject({ theme: "default", install: false });

		expect(fs.existsSync(path.join(tmpDir, "hex.config.json"))).toBe(true);
		const cssPath = path.join(tmpDir, "app/globals.css");
		expect(fs.existsSync(cssPath)).toBe(true);
		const css = fs.readFileSync(cssPath, "utf8");
		expect(css).toContain(`@import "tailwindcss";`);
		expect(css).toContain(`@import "tw-animate-css";`);
		expect(css).toContain("@theme inline {");
		expect(css).toContain("--color-background: hsl(var(--background));");
		// A palette-backed theme points the semantic token at a ramp entry and
		// puts the triplet there, so assert on the chain rather than the shape:
		// `--background` must resolve, through at most one hop, to `H S% L%`.
		const root = /:root \{[^}]*\}/.exec(css)?.[0] ?? "";
		const declared = (key: string) =>
			new RegExp(`--${key}:\\s*([^;]+);`).exec(root)?.[1]?.trim();
		const background = declared("background");
		const via = background === undefined ? null : /^var\(--([a-z0-9-]+)\)$/.exec(background);
		expect(via ? declared(via[1]) : background).toMatch(/^[\d.]+ [\d.]+% [\d.]+%$/);

		// v4 must NOT generate tailwind.config.ts
		expect(fs.existsSync(path.join(tmpDir, "tailwind.config.ts"))).toBe(false);
	});

	it("v4 prints tw-animate-css in the peer-deps line", async () => {
		writePkg({ tailwindcss: "^4" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		await initProject({ theme: "default", install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("tw-animate-css");
		expect(stdout).not.toContain("tailwindcss-animate");
	});

	it("v3 path: writes globals.css with @tailwind base + tailwind.config.ts", async () => {
		writePkg({ tailwindcss: "^3.4.0" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		await initProject({ theme: "default", install: false });

		const cssPath = path.join(tmpDir, "app/globals.css");
		const css = fs.readFileSync(cssPath, "utf8");
		expect(css).toContain("@tailwind base;");
		expect(css).toContain("@layer base {");
		expect(css).not.toContain(`@import "tailwindcss"`);

		const twConfigPath = path.join(tmpDir, "tailwind.config.ts");
		expect(fs.existsSync(twConfigPath)).toBe(true);
		const twConfig = fs.readFileSync(twConfigPath, "utf8");
		expect(twConfig).toContain(`import animate from "tailwindcss-animate";`);
		expect(twConfig).toContain(`darkMode: ["class"]`);
		expect(twConfig).toMatch(/"colors":\s*\{/);
	});

	it("v3 prints tailwindcss-animate in the peer-deps line", async () => {
		writePkg({ tailwindcss: "^3.4.0" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		await initProject({ theme: "default", install: false });
		const stdout = logSpy.mock.calls.flat().join("\n");
		expect(stdout).toContain("tailwindcss-animate");
		expect(stdout).not.toContain("tw-animate-css");
	});

	it("prefers src/app over app when both exist (matches Next's --src-dir flag)", async () => {
		writePkg({ tailwindcss: "^4" });
		fs.mkdirSync(path.join(tmpDir, "src/app"), { recursive: true });
		await initProject({ theme: "default", install: false });
		expect(fs.existsSync(path.join(tmpDir, "src/app/globals.css"))).toBe(true);
		expect(fs.existsSync(path.join(tmpDir, "app/globals.css"))).toBe(false);
	});

	it("does not overwrite an existing globals.css unless --overwrite is set", async () => {
		writePkg({ tailwindcss: "^4" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		const cssPath = path.join(tmpDir, "app/globals.css");
		fs.writeFileSync(cssPath, "/* user content */");

		await initProject({ theme: "default", install: false });
		expect(fs.readFileSync(cssPath, "utf8")).toBe("/* user content */");

		await initProject({ theme: "default", overwrite: true, install: false });
		expect(fs.readFileSync(cssPath, "utf8")).toContain(`@import "tailwindcss"`);
	});

	it("creates the app/ directory if neither app nor src/app exists yet", async () => {
		writePkg({ tailwindcss: "^4" });
		await initProject({ theme: "default", install: false });
		expect(fs.existsSync(path.join(tmpDir, "app/globals.css"))).toBe(true);
	});

	it("rejects unknown theme presets with a clear message", async () => {
		writePkg({ tailwindcss: "^4" });
		fs.mkdirSync(path.join(tmpDir, "app"));
		await expect(initProject({ theme: "neon-bunny" as string })).rejects.toThrow(/process\.exit\(1\)/);
		const errOutput = errSpy.mock.calls.flat().join("\n");
		expect(errOutput).toMatch(/Unknown theme/);
	});

	describe("granular --overwrite", () => {
		it("--overwrite=globals.css replaces only globals.css; tailwind.config.ts is preserved", async () => {
			writePkg({ tailwindcss: "^3" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/globals.css"), "/* user css */");
			fs.writeFileSync(path.join(tmpDir, "tailwind.config.ts"), "/* user tailwind */");

			const targets = new Set(["globals.css"] as const);
			await initProject({ theme: "default", overwrite: targets as never, install: false });

			expect(fs.readFileSync(path.join(tmpDir, "app/globals.css"), "utf8")).toContain(
				"@tailwind base",
			);
			expect(fs.readFileSync(path.join(tmpDir, "tailwind.config.ts"), "utf8")).toBe(
				"/* user tailwind */",
			);
		});

		it("--overwrite=tailwind.config.ts replaces only tailwind.config.ts", async () => {
			writePkg({ tailwindcss: "^3" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/globals.css"), "/* user css */");
			fs.writeFileSync(path.join(tmpDir, "tailwind.config.ts"), "/* user tailwind */");

			const targets = new Set(["tailwind.config.ts"] as const);
			await initProject({ theme: "default", overwrite: targets as never, install: false });

			expect(fs.readFileSync(path.join(tmpDir, "app/globals.css"), "utf8")).toBe("/* user css */");
			expect(fs.readFileSync(path.join(tmpDir, "tailwind.config.ts"), "utf8")).not.toBe(
				"/* user tailwind */",
			);
		});

		it("--overwrite=all replaces both", async () => {
			writePkg({ tailwindcss: "^3" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/globals.css"), "/* user css */");
			fs.writeFileSync(path.join(tmpDir, "tailwind.config.ts"), "/* user tailwind */");

			const targets = new Set(["all"] as const);
			await initProject({ theme: "default", overwrite: targets as never, install: false });

			expect(fs.readFileSync(path.join(tmpDir, "app/globals.css"), "utf8")).not.toBe("/* user css */");
			expect(fs.readFileSync(path.join(tmpDir, "tailwind.config.ts"), "utf8")).not.toBe(
				"/* user tailwind */",
			);
		});

		it("legacy --overwrite=true (boolean) still replaces everything for backwards compat", async () => {
			writePkg({ tailwindcss: "^3" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/globals.css"), "/* user css */");
			fs.writeFileSync(path.join(tmpDir, "tailwind.config.ts"), "/* user tailwind */");

			await initProject({ theme: "default", overwrite: true, install: false });

			expect(fs.readFileSync(path.join(tmpDir, "app/globals.css"), "utf8")).not.toBe("/* user css */");
			expect(fs.readFileSync(path.join(tmpDir, "tailwind.config.ts"), "utf8")).not.toBe(
				"/* user tailwind */",
			);
		});
	});

	describe("--check mode", () => {
		it("exits 0 on a clean install", async () => {
			writePkg({
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^3",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			});
			fs.mkdirSync(path.join(tmpDir, "app"));
			await initProject({ theme: "default", install: false });
			await expect(initProject({ theme: "default", check: true })).rejects.toThrow(
				/process\.exit\(0\)/,
			);
		});

		it("exits 1 on missing config / drift", async () => {
			writePkg({}); // no tailwindcss → doctor will fail
			await expect(initProject({ theme: "default", check: true })).rejects.toThrow(
				/process\.exit\(1\)/,
			);
		});
	});

	describe("AI-onboarding surface", () => {
		it("writes the studio URL into hex.config.json so agents discover it", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			await initProject({ theme: "default", install: false });
			const cfg = JSON.parse(fs.readFileSync(path.join(tmpDir, "hex.config.json"), "utf-8")) as {
				studio?: string;
			};
			expect(cfg.studio).toBe("https://hex-core.dev/studio");
		});

		it("prints the studio tip in the post-init output", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			await initProject({ theme: "default", install: false });
			const stdout = logSpy.mock.calls.flat().join("\n");
			expect(stdout).toMatch(/hex-core\.dev\/studio/);
		});

		it("does NOT wire @hex-core/mcp by default (opt-in only)", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			await initProject({ theme: "default", install: false });
			expect(fs.existsSync(path.join(tmpDir, ".mcp.json"))).toBe(false);
			const stdout = logSpy.mock.calls.flat().join("\n");
			// Prints the opt-in tip pointing at --mcp + the docs URL.
			expect(stdout).toMatch(/--mcp/);
			expect(stdout).toMatch(/hex-core\.dev\/docs\/mcp/);
		});

		it("writes .mcp.json at repo root when --mcp is passed and no MCP config exists yet", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			await initProject({ theme: "default", install: false, mcp: true });
			const cfgPath = path.join(tmpDir, ".mcp.json");
			expect(fs.existsSync(cfgPath)).toBe(true);
			const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8")) as {
				mcpServers?: Record<string, unknown>;
			};
			expect("hex-core" in (cfg.mcpServers ?? {})).toBe(true);
		});

		it("merges into an existing .mcp.json instead of clobbering it", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(
				path.join(tmpDir, ".mcp.json"),
				JSON.stringify({ mcpServers: { other: { command: "node" } } }),
			);
			await initProject({ theme: "default", install: false, mcp: true });
			const cfg = JSON.parse(fs.readFileSync(path.join(tmpDir, ".mcp.json"), "utf-8")) as {
				mcpServers?: Record<string, unknown>;
			};
			const servers = cfg.mcpServers ?? {};
			expect("other" in servers).toBe(true);
			expect("hex-core" in servers).toBe(true);
		});

		it("surfaces the file path when an existing .mcp.json is malformed JSON", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, ".mcp.json"), "{ broken");
			await initProject({ theme: "default", install: false, mcp: true });
			const stdout = logSpy.mock.calls.flat().join("\n");
			expect(stdout).toMatch(/\.mcp\.json isn't valid JSON/);
			// The file must be left exactly as the user wrote it.
			expect(fs.readFileSync(path.join(tmpDir, ".mcp.json"), "utf-8")).toBe("{ broken");
		});
	});


	describe("other project layouts", () => {
		const stdout = () => logSpy.mock.calls.flat().join("\n");

		it("writes the stylesheet next to a Vite entry and says how to load it", async () => {
			writePkg({ tailwindcss: "^4", react: "^19", vite: "^8" });
			fs.mkdirSync(path.join(tmpDir, "src"));
			fs.writeFileSync(path.join(tmpDir, "src/main.tsx"), 'import "./index.css";\n');
			await initProject({ theme: "default", install: false });
			expect(fs.existsSync(path.join(tmpDir, "src/globals.css"))).toBe(true);
			expect(fs.existsSync(path.join(tmpDir, "app"))).toBe(false);
			expect(stdout()).toContain('Add `import "./globals.css";` to src/main.tsx');
		});

		it("says nothing about the import when the entry has it", async () => {
			writePkg({ tailwindcss: "^4", next: "^16", react: "^19" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/layout.tsx"), 'import "./globals.css";\n');
			await initProject({ theme: "default", install: false });
			expect(stdout()).not.toContain("One manual step");
		});

		/** A Next project whose tsconfig maps `@/*` to `root`. */
		const writeNext = (root: string, files: Record<string, string>): void => {
			writePkg({ tailwindcss: "^4", next: "^16", react: "^19" });
			const tsconfig = JSON.stringify({ compilerOptions: { paths: { "@/*": [`${root}/*`] } } });
			for (const [file, content] of Object.entries({ "tsconfig.json": tsconfig, ...files })) {
				fs.mkdirSync(path.dirname(path.join(tmpDir, file)), { recursive: true });
				fs.writeFileSync(path.join(tmpDir, file), content);
			}
		};

		it("uses the stylesheet a Pages Router project already loads", async () => {
			writeNext("./src", {
				"src/pages/_app.tsx": 'import "@/styles/globals.css";\n',
				"src/styles/globals.css": "",
			});
			await initProject({ theme: "default", install: false, overwrite: true });
			expect(fs.readFileSync(path.join(tmpDir, "src/styles/globals.css"), "utf8")).toContain("--primary");
			expect(fs.existsSync(path.join(tmpDir, "app"))).toBe(false);
			expect(stdout()).not.toContain("One manual step");
		});

		it("does not start an app folder in a Pages Router project", async () => {
			writeNext(".", { "pages/_app.js": "" });
			await initProject({ theme: "default", install: false });
			expect(fs.existsSync(path.join(tmpDir, "app"))).toBe(false);
			expect(stdout()).toContain('Add `import "../styles/globals.css";` to pages/_app.js');
		});

		it("is not misled by an import of another globals.css", async () => {
			writeNext(".", { "app/layout.tsx": 'import "@/theme/globals.css";\n', "theme/globals.css": "" });
			await initProject({ theme: "default", install: false });
			expect(stdout()).toContain('Add `import "./globals.css";` to app/layout.tsx');
		});

		it.each(["../globals.css", "@/app/globals.css"])("finds `%s` in a locale layout", async (specifier) => {
			writeNext(".", { "app/[locale]/layout.tsx": `import "${specifier}";\n` });
			await initProject({ theme: "default", install: false });
			expect(stdout()).not.toContain("One manual step");
		});

		it("does not name an entry file that is not there", async () => {
			writeNext(".", { "app/[locale]/layout.tsx": "" });
			await initProject({ theme: "default", install: false });
			expect(stdout()).toContain("Import app/globals.css in your app's entry file");
		});

		it.each(["js", "cjs", "mjs"])("does not add a config Tailwind ignores next to tailwind.config.%s", async (ext) => {
			writePkg({ tailwindcss: "^3.4.0" });
			const config = path.join(tmpDir, `tailwind.config.${ext}`);
			fs.writeFileSync(config, "module.exports = {};");
			await initProject({ theme: "default", install: false, overwrite: true });
			expect(fs.existsSync(path.join(tmpDir, "tailwind.config.ts"))).toBe(false);
			expect(fs.readFileSync(config, "utf8")).toBe("module.exports = {};");
			expect(stdout()).toContain("tailwindcss-animate");
			expect(stdout()).toMatch(/Merge darkMode, theme\.extend and plugins/);
		});

		it("prints the project's package manager", async () => {
			writePkg({ tailwindcss: "^4" });
			fs.writeFileSync(path.join(tmpDir, "package-lock.json"), "{}");
			await initProject({ theme: "default", install: false });
			expect(stdout()).toContain("npm install clsx");
			expect(stdout()).not.toContain("pnpm add");
		});
	});

	describe("--theme", () => {
		it.each([{}, { platform: "native" }, { platform: "html" }] as const)("writes nothing for an unknown theme %j", async (options) => {
			writePkg({ tailwindcss: "^4" });
			fs.mkdirSync(path.join(tmpDir, "app"));
			fs.writeFileSync(path.join(tmpDir, "app/globals.css"), "/* mine */");
			const before = fs.readdirSync(tmpDir);
			await expect(initProject({ theme: "nope", install: false, ...options })).rejects.toThrow(/process\.exit\(1\)/);
			expect(fs.readdirSync(tmpDir)).toEqual(before);
			expect(errSpy.mock.calls.flat().join("\n")).toContain("hex theme list");
		});

		it("accepts every preset `hex theme list` shows", async () => {
			writePkg({ tailwindcss: "^4" });
			await initProject({ theme: "stripe", install: false });
			expect(fs.readFileSync(path.join(tmpDir, "app/globals.css"), "utf8")).toContain(":root");
		});
	});
});
