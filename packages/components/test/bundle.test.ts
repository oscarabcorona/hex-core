import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { classifySources, hasUseClientDirective } from "../scripts/_client-patterns.mjs";

/**
 * Bundle-shape tests for the per-component split (1.4.0+).
 *
 * The previous version of this file kept hand-curated `RSC_SAFE` and
 * `CLIENT_ONLY` lists. Stepper + TimePicker silently slipped through
 * because the lists weren't auto-derived. This rewrite uses the same
 * `_client-patterns.mjs` classifier the inject script uses, so any new
 * component (or any tightening of the heuristic) is checked end-to-end
 * with no test edits required.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(here, "../dist");
const srcDir = path.resolve(here, "../src");

function read(file: string): string {
	return fs.readFileSync(path.join(distDir, file), "utf8");
}

/**
 * Run an expression over built files in Node itself. Vitest's own loader
 * would resolve them its way, not as an app's server does.
 * @param files - File names inside `dist/`, available as `modules[0]`, …
 * @param expression - What to print; must be JSON
 * @returns The parsed value
 */
function inNode(files: string[], expression: string): unknown {
	const urls = files.map((file) => pathToFileURL(path.join(distDir, file)).href);
	const script = `const modules = await Promise.all(${JSON.stringify(urls)}.map((url) => import(url)));
		process.stdout.write(JSON.stringify(${expression}));`;
	return JSON.parse(
		execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: here, encoding: "utf8" }),
	);
}

const sourceClassification = classifySources(srcDir);

const expectedClient: string[] = [];
const expectedServer: string[] = [];
for (const [rel, kind] of Object.entries(sourceClassification)) {
	const base = path.basename(rel, path.extname(rel));
	const distFile = `${base}.js`;
	if (kind === "client") expectedClient.push(distFile);
	else expectedServer.push(distFile);
}

describe("dist bundle shape", () => {
	it("emits one entry per component (.js + .d.ts)", () => {
		for (const file of [...expectedClient, ...expectedServer]) {
			expect(fs.existsSync(path.join(distDir, file)), `missing ${file}`).toBe(true);
			expect(
				fs.existsSync(path.join(distDir, file.replace(/\.js$/, ".d.ts"))),
				`missing types for ${file}`,
			).toBe(true);
		}
	});

	it("RSC-safe components ship without a 'use client' directive", () => {
		const offenders = expectedServer.filter((file) => hasUseClientDirective(read(file)));
		expect(offenders, `dist files marked client when source is server-safe: ${offenders.join(", ")}`).toEqual([]);
	});

	it("RSC-safe dist files do not import @radix-ui packages transitively", () => {
		// Source-level classifier marks files based on what the SOURCE
		// imports, but `splitting: false` can pull a Radix-using module
		// in via a shared variant or helper. Pagination + buttonVariants
		// was the canonical regression — variants live in their own file
		// now. This guard catches any future analog.
		const offenders = expectedServer.filter((file) => /from ['"]@radix-ui\//.test(read(file)));
		expect(
			offenders,
			`server-safe dist files leak Radix imports (will fail in Next.js RSC): ${offenders.join(", ")}`,
		).toEqual([]);
	});

	it("client-only components ship with a 'use client' directive", () => {
		const offenders = expectedClient.filter((file) => !hasUseClientDirective(read(file)));
		expect(offenders, `dist files missing required "use client": ${offenders.join(", ")}`).toEqual([]);
	});

	it("the main entry only re-exports the per-component files", () => {
		const index = read("index.js");
		// Each file carries its own directive, so server-safe ones stay usable
		// on the server.
		expect(hasUseClientDirective(index)).toBe(false);
		const specifiers = [...index.matchAll(/(?:from|import)\s*\(?["']([^"']+)["']/g)].map((m) => m[1]);
		expect(specifiers.length).toBeGreaterThan(100);
		const offenders = specifiers.filter(
			(id) => !id.startsWith("./") || !fs.existsSync(path.join(distDir, id)),
		);
		expect(offenders, `index.js must only import built files: ${offenders.join(", ")}`).toEqual([]);
	});

	it("the main entry and a component's own path share one module", () => {
		// Two copies means two React contexts, so mixed imports would break.
		const pairs = [
			["carousel.js", "Carousel"],
			["toggle-group.js", "ToggleGroup"],
			["button.js", "Button"],
			["auth-adapter.js", "mockAuthAdapter"],
		];
		const names = JSON.stringify(pairs.map(([, name]) => name));
		const shared = inNode(
			["index.js", ...pairs.map(([file]) => file)],
			`${names}.filter((name, i) => modules[0][name] && modules[0][name] === modules[i + 1][name])`,
		);
		expect(shared).toEqual(pairs.map(([, name]) => name));
	}, 60_000);

	it("the server can call buttonVariants through its own entry", () => {
		expect(hasUseClientDirective(read("button-variants.js"))).toBe(false);
		expect(inNode(["button-variants.js"], "modules[0].buttonVariants()")).toContain("inline-flex");
	}, 60_000);

	it("the mock auth adapter is a client file, so a server page can pass it as a prop", () => {
		expect(hasUseClientDirective(read("auth-adapter.js"))).toBe(true);
	});

	it("require() finds the entries, for Node versions that can require ES modules", () => {
		const require = createRequire(import.meta.url);
		for (const id of ["@hex-core/components", "@hex-core/components/button", "@hex-core/components/schemas"]) {
			expect(() => require.resolve(id), id).not.toThrow();
		}
	});

	it("peer ranges leave out versions that lack an export we import", () => {
		const { peerDependencies } = JSON.parse(
			fs.readFileSync(path.resolve(here, "../package.json"), "utf8"),
		);
		// `Group` and `Separator` arrived in 4, `OTPInputContext` in 1.2.
		expect(peerDependencies["react-resizable-panels"]).not.toMatch(/\^[0-3]\./);
		expect(peerDependencies["input-otp"]).not.toMatch(/\^1\.[01]\./);
		// `hex add` warns about an older version only when the item names a range.
		for (const [slug, peer] of [["resizable", "react-resizable-panels"], ["input-otp", "input-otp"]]) {
			const schema = fs.readFileSync(path.join(srcDir, `components/${slug}/${slug}.schema.ts`), "utf8");
			expect(schema).toContain(`"${peer}@${peerDependencies[peer]}"`);
		}
	});

	it("the README lists the optional peers of every component that needs one", () => {
		const { peerDependenciesMeta } = JSON.parse(
			fs.readFileSync(path.resolve(here, "../package.json"), "utf8"),
		);
		const rows = fs
			.readFileSync(path.resolve(here, "../README.md"), "utf8")
			.split("\n")
			.filter((line) => line.startsWith("|"));
		const missing: string[] = [];
		// The code examples inside schemas.js look like imports.
		const files = fs.readdirSync(distDir).filter((f) => f.endsWith(".js") && f !== "schemas.js");
		for (const file of files) {
			const name = path.basename(file, ".js");
			const imports = [...read(file).matchAll(/(?:from|import)\s*\(?["']([^"'./][^"']*)["']/g)].map((m) => m[1]);
			const row = rows.find((line) => line.split("|")[1].includes(`\`${name}\``)) ?? "";
			for (const peer of Object.keys(peerDependenciesMeta)) {
				const used = imports.some((id) => id === peer || id.startsWith(`${peer}/`));
				if (used && !row.includes(`\`${peer}\``)) missing.push(`${name} needs ${peer}`);
			}
		}
		expect(missing).toEqual([]);
	});

	it("schemas entry exposes the typed manifest", () => {
		expect(fs.existsSync(path.join(distDir, "schemas.js"))).toBe(true);
		expect(fs.existsSync(path.join(distDir, "schemas.d.ts"))).toBe(true);
		// Spot-check that representative schemas survive the move and the
		// types still resolve via @hex-core/registry. If a future change
		// removes the registry coupling at the type level (e.g. inlining
		// ComponentSchemaDefinition) update this test alongside the change.
		const schemasDts = read("schemas.d.ts");
		expect(schemasDts).toMatch(/buttonSchema/);
		expect(schemasDts).toMatch(/cardSchema/);
		expect(schemasDts).toMatch(/dialogSchema/);
	});

	it("per-component bundles stay under 24KB raw (with named exceptions)", () => {
		// 24KB default cap — sits comfortably above primitives + components
		// (~12KB max for combobox/command) AND blocks (auth-sign-up-card
		// composes Card + 4 form fields + terms + social section, ships
		// ~22KB). Catches accidental imports of large transitive libs
		// (d3, mermaid, xterm), not inherent composition size.
		//
		// 32KB markdown exception — markdown.js inlines closeUnterminated +
		// remarkAdmonitions + 5 slot renderers (InlineCitation/Sources/
		// ToolCall/Reasoning routing + the inline-code path) into a single
		// self-contained file so the registry CLI distribution path ships
		// one file. If a 6th slot lands, prefer extracting the slots into a
		// `slots/` subdir + restoring the 24KB default rather than bumping
		// this further.
		//
		// The other exceptions are large in their own right, with no heavy
		// library inside: chart draws four chart types without one, schedule
		// has three calendar views, questionnaire four question types plus a
		// parser for model output, rich-text its toolbar and link editor
		// (Tiptap itself loads on demand), date-time-picker holds a
		// calendar, a popover and the typed time segments, and signature-pad
		// draws, types, smooths lines and writes its own SVG and PNG.
		const PER_COMPONENT_LIMIT = 24 * 1024;
		const LIMITS = new Map([
			["markdown.js", 32 * 1024],
			["chart.js", 36 * 1024],
			["schedule.js", 36 * 1024],
			["questionnaire.js", 31 * 1024],
			["date-time-picker.js", 28 * 1024],
			["rich-text.js", 30 * 1024],
			["signature-pad.js", 28 * 1024],
		]);
		const all = fs
			.readdirSync(distDir)
			.filter((f) => f.endsWith(".js") && f !== "index.js" && f !== "schemas.js");
		for (const file of all) {
			const size = fs.statSync(path.join(distDir, file)).size;
			const limit = LIMITS.get(file) ?? PER_COMPONENT_LIMIT;
			expect(size, `${file} grew past ${limit / 1024}KB raw (${size} bytes)`).toBeLessThan(limit);
		}
	});

	it("does not import @hex-core/registry at runtime", () => {
		const allJs = fs.readdirSync(distDir).filter((f) => f.endsWith(".js"));
		const offenders: string[] = [];
		for (const file of allJs) {
			if (read(file).includes("@hex-core/registry")) offenders.push(file);
		}
		expect(offenders, `registry must not appear in runtime JS: ${offenders.join(", ")}`).toEqual([]);
	});

	it("barrel index.d.ts no longer pulls in @hex-core/registry", () => {
		// After moving schema re-exports out of the barrel, the public
		// type surface should be free of the registry dependency. Schema
		// consumers explicitly use `@hex-core/components/schemas`.
		const barrelDts = read("index.d.ts");
		expect(barrelDts).not.toContain("@hex-core/registry");
	});

	it("no component directory contains both <name>.tsx and index.{ts,tsx} (rule-4 invariant)", () => {
		// `scripts/build-registry.ts` `discoverDependencies()` rule 4 ships
		// every direct same-dir sibling of the entry file. If a component
		// dir gains an `index.ts(x)`, the CLI distribution would write
		// `components/ui/index.ts` and clobber a consumer's barrel. Keep
		// the invariant — anyone tempted to add an index needs to rework
		// rule 4 first.
		const roots = [
			path.join(srcDir, "ai"),
			path.join(srcDir, "components"),
			path.join(srcDir, "primitives"),
		];
		const offenders: string[] = [];
		for (const root of roots) {
			if (!fs.existsSync(root)) continue;
			for (const entry of fs.readdirSync(root)) {
				const subdir = path.join(root, entry);
				if (!fs.statSync(subdir).isDirectory()) continue;
				const hasNamedTsx = fs.existsSync(path.join(subdir, `${entry}.tsx`));
				const hasIndex =
					fs.existsSync(path.join(subdir, "index.ts")) ||
					fs.existsSync(path.join(subdir, "index.tsx"));
				if (hasNamedTsx && hasIndex) {
					offenders.push(`${path.basename(root)}/${entry}`);
				}
			}
		}
		expect(
			offenders,
			`component dirs with both <name>.tsx and index.{ts,tsx} (CLI distribution would overwrite consumer barrels): ${offenders.join(", ")}`,
		).toEqual([]);
	});
});
