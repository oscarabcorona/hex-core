import * as fs from "node:fs";
import * as path from "node:path";
import { parseGraph } from "@hex-core/payload";
import pc from "picocolors";
import { detectTailwind, findTailwindConfig } from "../lib/detect-tailwind.js";
import { findGlobalsCss } from "../lib/globals-css.js";
import { readHexConfig } from "../lib/hex-config.js";
import { HTML_STYLESHEET } from "../lib/html-template.js";
import type { PlatformKind } from "../lib/detect-framework.js";
import { detectSrcLayout, resolveAlias } from "../lib/resolve-alias.js";
import { findRegistryDir } from "../lib/registry-dir.js";
import { detectPackageManager, installCommand } from "../lib/package-manager.js";
import { resolvePlatform } from "../lib/resolve-platform.js";
import { type AliasConfig, DEFAULT_ALIASES } from "../lib/rewrite-imports.js";
import { walkSourceFiles } from "../lib/walk-sources.js";

export type CheckStatus = "pass" | "fail" | "warn" | "info";

export interface Check {
	name: string;
	status: CheckStatus;
	hint?: string;
}

interface PackageJson {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

interface DoctorContext {
	cwd: string;
	pkg?: PackageJson;
	aliases: AliasConfig;
	tailwindVersion: "v3" | "v4" | "missing";
	componentsDir: string;
	/**
	 * Which renderer this project targets. Nearly every check below is
	 * web-shaped — a `globals.css` under `app/`, an animate plugin, Radix
	 * packages — and running them against an Expo app reported a correct
	 * NativeWind install as a wall of failures.
	 */
	platform: PlatformKind;
}

/**
 * Diagnose a Hex Core install. Returns a flat list of checks so the runner
 * can render them with the desired UI (icons, color, exit-code policy).
 *
 * Pure with respect to fs/cwd — no spawn, no install — so tests can
 * stamp out a tmpdir, run `runDoctor`, and assert on the result without
 * mocks.
 */
export interface DoctorOptions {
	/**
	 * When true, also run the layout-pattern scans:
	 *   - components installed in `components/ui/` but never imported
	 *   - hand-rolled layout markup that a composition primitive would replace
	 * Quiet by default — only runs when `--layout` is passed because the
	 * scans walk the entire `src/` (or `app/` + `components/`) tree.
	 */
	layout?: boolean;
}

export async function runDoctor(
	cwd: string = process.cwd(),
	options: DoctorOptions = {},
): Promise<Check[]> {
	const ctx = buildContext(cwd);
	const checks: Check[] = [];
	checks.push(checkHexConfig(ctx));
	checks.push(checkTailwind(ctx));
	// An HTML project has no aliases, no lib/utils, no React peers and no
	// shadcn to migrate from: the stylesheet is the whole setup.
	if (ctx.platform === "html") {
		checks.push(checkHtmlStylesheet(ctx));
		return checks;
	}
	checks.push(checkAliasConsistency(ctx));
	checks.push(checkLibUtils(ctx));
	if (ctx.platform === "native") {
		checks.push(checkNativeGlobalCss(ctx));
		checks.push(...checkNativeDeps(ctx));
		checks.push(checkNativeTailwindConfig(ctx));
		checks.push(checkPortalHost(ctx));
		checks.push(...checkRnPrimitiveDeps(ctx));
	} else {
		checks.push(checkGlobalsCss(ctx));
		checks.push(...checkBaseDeps(ctx));
		if (ctx.tailwindVersion === "v3") checks.push(checkTailwindConfig(ctx));
		checks.push(...checkRadixDeps(ctx));
	}
	checks.push(checkShadcnArtifacts(ctx));
	checks.push(checkCatalogGraph());
	// The layout scans look for `space-y-*` chains, breakpoint grids and
	// dashed empty-state divs. None of those are React Native idioms, so on
	// native they would only ever produce noise.
	if (options.layout && ctx.platform === "web") {
		checks.push(...checkLayoutPatterns(ctx));
	}
	return checks;
}

/**
 * The native counterpart of {@link checkGlobalsCss}.
 *
 * `hex init --platform native` writes `global.css` at the project root (the
 * Metro `input` path), not `app/globals.css`, and NativeWind 4 is built on
 * Tailwind v3, so the v3 directive form is correct rather than stale.
 * @param ctx - Doctor context
 * @returns The check result
 */
function checkNativeGlobalCss(ctx: DoctorContext): Check {
	const target = path.join(ctx.cwd, "global.css");
	if (!fs.existsSync(target)) {
		return {
			name: "global.css",
			status: "fail",
			hint: "Run `hex init --platform native` to scaffold global.css and the NativeWind config chain.",
		};
	}
	const css = fs.readFileSync(target, "utf-8");
	if (!css.includes("@tailwind base")) {
		return {
			name: "global.css uses Tailwind v3 directives",
			status: "fail",
			hint: "NativeWind 4 is built on Tailwind v3. Re-run `hex init --platform native --overwrite`.",
		};
	}
	// React Native resolves no `var()` chain, so the native token block is
	// emitted as literal HSL triplets. A `var(` here means a web stylesheet
	// was copied in, and every colour will silently fall back.
	if (css.includes("var(--")) {
		return {
			name: "global.css tokens are literal",
			status: "fail",
			hint: "global.css contains var() references, which React Native cannot resolve. Re-run `hex init --platform native --overwrite`.",
		};
	}
	return { name: "global.css", status: "pass" };
}

/**
 * Base dependencies for a native project.
 *
 * Deliberately not {@link checkBaseDeps}: there is no animate plugin on
 * native, and NativeWind plus safe-area-context are load-bearing instead.
 * @param ctx - Doctor context
 * @returns One check per expected package
 */
function checkNativeDeps(ctx: DoctorContext): Check[] {
	const deps = [
		"clsx",
		"tailwind-merge",
		"class-variance-authority",
		"nativewind",
		"react-native-safe-area-context",
	];
	return deps.map((dep) => {
		const present = depPresent(ctx.pkg, dep);
		return {
			name: dep,
			status: present ? "pass" : "fail",
			hint: present ? undefined : `Install with \`${installCommand(detectPackageManager(ctx.cwd), [dep])}\` or re-run \`hex init --platform native\`.`,
		};
	});
}

/**
 * Check the NativeWind preset is wired into the Tailwind config.
 *
 * Without the preset the class strings compile to nothing and every
 * component renders unstyled, which is hard to trace back from the symptom.
 * @param ctx - Doctor context
 * @returns The check result
 */
function checkNativeTailwindConfig(ctx: DoctorContext): Check {
	const target = findTailwindConfig(ctx.cwd);
	if (!target) {
		return {
			name: "tailwind.config.js",
			status: "fail",
			hint: "Run `hex init --platform native` to scaffold tailwind.config.js.",
		};
	}
	if (!fs.readFileSync(path.join(ctx.cwd, target), "utf-8").includes("nativewind/preset")) {
		return {
			name: `${target} has the NativeWind preset`,
			status: "fail",
			hint: "Add `presets: [require(\"nativewind/preset\")]` — without it the class strings compile to nothing.",
		};
	}
	return { name: target, status: "pass" };
}

/**
 * Check that a `PortalHost` is mounted somewhere.
 *
 * Dialog, AlertDialog, Popover, Tooltip and Select all render through it.
 * Without one they mount and never appear, with no error — the single most
 * common native setup failure, and the reason five schemas call it out.
 * @param ctx - Doctor context
 * @returns A `warn` when absent, since a project may install none of those
 */
function checkPortalHost(ctx: DoctorContext): Check {
	if (!fs.existsSync(ctx.componentsDir)) return { name: "PortalHost mounted", status: "pass" };
	const overlays = ["dialog.tsx", "alert-dialog.tsx", "popover.tsx", "tooltip.tsx", "select.tsx"];
	const installed = overlays.some((f) => fs.existsSync(path.join(ctx.componentsDir, f)));
	if (!installed) return { name: "PortalHost mounted", status: "pass" };

	for (const file of walkSourceFiles(ctx.cwd, [".ts", ".tsx", ".js", ".jsx"])) {
		if (fs.readFileSync(file, "utf-8").includes("PortalHost")) {
			return { name: "PortalHost mounted", status: "pass" };
		}
	}
	return {
		name: "PortalHost mounted",
		status: "warn",
		hint: "Overlay components are installed but no <PortalHost /> was found. Mount one in your root layout or they will never appear.",
	};
}

/**
 * The native counterpart of {@link checkRadixDeps} — same idea, different
 * primitive family.
 * @param ctx - Doctor context
 * @returns One check per `@rn-primitives/*` package the installed files import
 */
function checkRnPrimitiveDeps(ctx: DoctorContext): Check[] {
	if (!fs.existsSync(ctx.componentsDir)) return [];
	const files = fs.readdirSync(ctx.componentsDir).filter((f) => /\.tsx?$/.test(f));
	const specs = new Set<string>();
	for (const f of files) {
		const content = fs.readFileSync(path.join(ctx.componentsDir, f), "utf-8");
		for (const m of content.matchAll(/from\s+["'](@rn-primitives\/[^"']+)["']/g)) specs.add(m[1]);
	}
	return [...specs].sort().map((spec) => {
		const present = depPresent(ctx.pkg, spec);
		return {
			name: spec,
			status: present ? "pass" : "fail",
			hint: present ? undefined : `Install with \`${installCommand(detectPackageManager(ctx.cwd), [spec])}\`.`,
		};
	});
}

/**
 * Detect shadcn artifacts left over after a partial migration. The two
 * positive signals — `components.json` (shadcn-ui's marker) and
 * `<components>/ui/toast.tsx` — survive `hex migrate` only when the user
 * skipped them or aborted mid-flight. Surfaces as `warn` so re-running
 * `hex migrate` is the obvious next step.
 * @param ctx - Doctor context (carries cwd + resolved components dir).
 * @returns A `pass` check when no artifacts are found, otherwise a `warn`
 *          listing what's left.
 */
function checkShadcnArtifacts(ctx: DoctorContext): Check {
	const componentsJsonAtRoot = fs.existsSync(path.join(ctx.cwd, "components.json"));
	const componentsJsonAtSrc = fs.existsSync(path.join(ctx.cwd, "src", "components.json"));
	const toastTsx = fs.existsSync(path.join(ctx.componentsDir, "toast.tsx"));
	const useToastDir = fs.existsSync(path.join(ctx.cwd, "hooks", "use-toast.ts")) ||
		fs.existsSync(path.join(ctx.cwd, "src", "hooks", "use-toast.ts"));
	const found = componentsJsonAtRoot || componentsJsonAtSrc || toastTsx || useToastDir;
	if (!found) {
		return { name: "no shadcn artifacts", status: "pass" };
	}
	const bits: string[] = [];
	if (componentsJsonAtRoot) bits.push("components.json");
	if (componentsJsonAtSrc) bits.push("src/components.json");
	if (toastTsx) bits.push("toast.tsx");
	if (useToastDir) bits.push("hooks/use-toast.ts");
	return {
		name: "shadcn artifacts left over",
		status: "warn",
		// With a hex config and no components.json, migrate has run and kept toast on purpose.
		hint:
			componentsJsonAtRoot || componentsJsonAtSrc || readHexConfig(ctx.cwd).status === "missing"
				? `Found: ${bits.join(", ")}. Run \`hex migrate\` to finish converting.`
				: `Found: ${bits.join(", ")}. Move the files that import them to sonner, then delete them.`,
	};
}

/**
 * Verify the CLI's bundled registry ships a parseable catalog graph —
 * `hex map` / `hex poc` / `hex graph` depend on it. A missing graph means
 * a stale CLI tarball (pre-graph release) or an interrupted
 * `build:registry` in monorepo dev. Reported as `fail`, not `warn`: without
 * it `loadCatalog()` exits 1, taking `hex map` / `hex poc` / `hex graph`
 * down with it.
 * @returns A `pass` check when graph.json loads, otherwise a `fail`.
 */
function checkCatalogGraph(): Check {
	const registryDir = findRegistryDir();
	if (!registryDir) {
		return { name: "catalog graph", status: "fail", hint: "No registry directory found — reinstall @hex-core/cli." };
	}
	const graphPath = path.join(registryDir, "graph.json");
	if (!fs.existsSync(graphPath)) {
		return {
			name: "catalog graph",
			status: "fail",
			hint: "registry/graph.json missing — update @hex-core/cli (hex map/poc/graph exit 1 without it).",
		};
	}
	try {
		parseGraph(JSON.parse(fs.readFileSync(graphPath, "utf-8")));
	} catch (err) {
		return {
			name: "catalog graph",
			status: "fail",
			hint: `graph.json is invalid: ${err instanceof Error ? err.message : String(err)}`,
		};
	}
	return { name: "catalog graph", status: "pass" };
}

function buildContext(cwd: string): DoctorContext {
	const pkgPath = path.join(cwd, "package.json");
	let pkg: PackageJson | undefined;
	if (fs.existsSync(pkgPath)) {
		try {
			pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as PackageJson;
		} catch {
			pkg = undefined;
		}
	}

	// A broken config is reported by checkHexConfig; the rest runs on defaults.
	const config = readHexConfig(cwd);
	const aliases = { ...DEFAULT_ALIASES, ...(config.status === "ok" ? config.aliases : {}) };

	const tailwind = detectTailwind(cwd);
	return {
		cwd,
		pkg,
		aliases,
		tailwindVersion: tailwind.version,
		componentsDir: pickComponentsDir(cwd, aliases),
		platform: resolvePlatform(cwd).platform,
	};
}

/**
 * Pick the consumer's `components/ui` directory by resolving the configured
 * alias through `resolveAlias` (which honors tsconfig and src/ layout).
 * Falls back to whichever conventional directory exists if the resolved
 * alias points nowhere yet (first-run case).
 */
function pickComponentsDir(cwd: string, aliases: AliasConfig): string {
	const resolved = path.join(resolveAlias(cwd, aliases.components), "ui");
	if (fs.existsSync(resolved)) return resolved;
	const candidates = [path.join(cwd, "src", "components", "ui"), path.join(cwd, "components", "ui")];
	for (const c of candidates) {
		if (fs.existsSync(c)) return c;
	}
	return resolved;
}

/**
 * The HTML project's stylesheet: `hex.css`, which `hex init --platform html`
 * writes with Tailwind and the theme tokens.
 * @param ctx - Doctor context
 * @returns The check result
 */
function checkHtmlStylesheet(ctx: DoctorContext): Check {
	const target = path.join(ctx.cwd, HTML_STYLESHEET);
	if (!fs.existsSync(target)) {
		return { name: HTML_STYLESHEET, status: "fail", hint: "Run `hex init --platform html` to write it." };
	}
	const css = fs.readFileSync(target, "utf8");
	if (!css.includes('@import "tailwindcss"')) {
		return {
			name: HTML_STYLESHEET,
			status: "warn",
			hint: `${HTML_STYLESHEET} does not import tailwindcss; run \`hex init --platform html --overwrite hex.css\` to restore it.`,
		};
	}
	return { name: HTML_STYLESHEET, status: "pass" };
}

function checkHexConfig(ctx: DoctorContext): Check {
	const read = readHexConfig(ctx.cwd);
	if (read.status === "ok") return { name: "hex.config.json", status: "pass" };
	return {
		name: "hex.config.json",
		status: "fail",
		hint:
			read.status === "missing"
				? "Run `hex init` to scaffold the project config."
				: `It can't be used: ${read.reason}. Fix it, or \`hex add\` won't run.`,
	};
}

function checkTailwind(ctx: DoctorContext): Check {
	if (ctx.tailwindVersion === "missing") {
		return {
			name: "tailwindcss installed",
			status: "fail",
			hint: "Install tailwindcss before running hex init.",
		};
	}
	// NativeWind 4 is built on Tailwind 3.4.x and cannot load a v4 config.
	// The scaffolded `tailwind.config.js` uses the v3 shape, so a native
	// project on v4 renders completely unstyled — and because `hex init`
	// treats an installed `tailwindcss` of any major as satisfying the
	// requirement, nothing else in the toolchain says a word.
	if (ctx.platform === "native" && ctx.tailwindVersion !== "v3") {
		return {
			name: `tailwindcss ${ctx.tailwindVersion}`,
			status: "fail",
			hint: "NativeWind 4 requires Tailwind 3.4.x; the scaffolded config is the v3 shape and v4 cannot load it. Run `" + installCommand(detectPackageManager(ctx.cwd), ["tailwindcss@^3.4.0"], true) + "`.",
		};
	}
	// The HTML items use v4 syntax (`inset-ring-*`, `@custom-variant`).
	if (ctx.platform === "html" && ctx.tailwindVersion !== "v4") {
		return {
			name: `tailwindcss ${ctx.tailwindVersion}`,
			status: "fail",
			hint: `The HTML items need Tailwind v4. Run \`${installCommand(detectPackageManager(ctx.cwd), ["tailwindcss@^4"], true)}\`.`,
		};
	}
	return {
		name: `tailwindcss ${ctx.tailwindVersion}`,
		status: "pass",
	};
}

function checkLibUtils(ctx: DoctorContext): Check {
	const libDir = resolveAlias(ctx.cwd, ctx.aliases.lib);
	const utilsPath = path.join(libDir, "utils.ts");
	const utilsTsx = path.join(libDir, "utils.tsx");
	const exists = fs.existsSync(utilsPath) || fs.existsSync(utilsTsx);
	return {
		name: `${ctx.aliases.lib}/utils`,
		status: exists ? "pass" : "warn",
		hint: exists ? undefined : "Add any component (e.g. `hex add button`) — utils.ts is bundled with every install.",
	};
}

/**
 * Detect drift between `hex.config.json#aliases` and the actual
 * filesystem layout — the bug class the @hex-core/cli@0.4.0 reviewer
 * hit on every Next.js `--src-dir` project. Three drift modes:
 *
 * 1. Components live under `<cwd>/components/ui` but the resolver
 *    points at `<cwd>/src/components/ui` (or vice-versa). User has
 *    files in the wrong place; suggest `mv`.
 * 2. `aliases.components` is `@/...` but neither tsconfig nor src/
 *    layout exists — user will get cwd-rooted writes that may
 *    surprise them. Info-level (works, but explain).
 * 3. Resolved alias points at a directory that doesn't exist yet
 *    AND no `components/ui` exists at the fallback location either.
 *    First-run state; info-level.
 */
function checkAliasConsistency(ctx: DoctorContext): Check {
	const resolved = resolveAlias(ctx.cwd, ctx.aliases.components);
	const resolvedUiDir = path.join(resolved, "ui");
	const altUiDir = detectSrcLayout(ctx.cwd)
		? path.join(ctx.cwd, "components", "ui")
		: path.join(ctx.cwd, "src", "components", "ui");

	if (fs.existsSync(altUiDir) && !fs.existsSync(resolvedUiDir)) {
		const altRel = path.relative(ctx.cwd, altUiDir);
		const targetRel = path.relative(ctx.cwd, resolvedUiDir);
		return {
			name: "aliases match filesystem layout",
			status: "warn",
			hint: `Components are at ${altRel} but the resolver expects ${targetRel}. Run: mv ${altRel} ${targetRel} (and the matching lib/ dir).`,
		};
	}

	if (!fs.existsSync(resolvedUiDir)) {
		return {
			name: "aliases match filesystem layout",
			status: "info",
			hint: `Will write to ${path.relative(ctx.cwd, resolvedUiDir)} on first \`hex add\`.`,
		};
	}

	return { name: "aliases match filesystem layout", status: "pass" };
}

function checkGlobalsCss(ctx: DoctorContext): Check {
	const target = findGlobalsCss(ctx.cwd);
	if (!target) {
		return {
			name: "globals.css",
			status: "fail",
			hint: "Run `hex init` to scaffold globals.css for the detected Tailwind version.",
		};
	}
	const css = fs.readFileSync(path.join(ctx.cwd, target), "utf-8");
	const isV4 = css.includes(`@import "tailwindcss"`);
	const isV3 = css.includes("@tailwind base");
	const expectedV4 = ctx.tailwindVersion === "v4";
	if (expectedV4 && !isV4) {
		return {
			name: "globals.css matches Tailwind v4",
			status: "fail",
			hint: `Globals.css uses ${isV3 ? "v3" : "unknown"} syntax but tailwindcss is v4. Run \`hex init --overwrite\`.`,
		};
	}
	if (!expectedV4 && !isV3) {
		return {
			name: "globals.css matches Tailwind v3",
			status: "fail",
			hint: `Globals.css uses ${isV4 ? "v4" : "unknown"} syntax but tailwindcss is v3. Run \`hex init --overwrite\`.`,
		};
	}
	return {
		name: `globals.css (${expectedV4 ? "v4" : "v3"} syntax)`,
		status: "pass",
	};
}

function checkBaseDeps(ctx: DoctorContext): Check[] {
	const baseDeps = ["clsx", "tailwind-merge", "class-variance-authority"];
	if (ctx.tailwindVersion === "v4") baseDeps.push("tw-animate-css");
	if (ctx.tailwindVersion === "v3") baseDeps.push("tailwindcss-animate");
	return baseDeps.map((dep) => {
		const present = depPresent(ctx.pkg, dep);
		return {
			name: dep,
			status: present ? "pass" : "fail",
			hint: present ? undefined : `Install with \`${installCommand(detectPackageManager(ctx.cwd), [dep])}\` or re-run \`hex init\`.`,
		};
	});
}

function checkTailwindConfig(ctx: DoctorContext): Check {
	const target = findTailwindConfig(ctx.cwd);
	if (!target) {
		return {
			name: "tailwind.config.ts",
			status: "fail",
			hint: "Run `hex init` to scaffold tailwind.config.ts (Tailwind v3 only).",
		};
	}
	const content = fs.readFileSync(path.join(ctx.cwd, target), "utf-8");
	if (!content.includes("tailwindcss-animate")) {
		return {
			name: `${target} has tailwindcss-animate plugin`,
			status: "warn",
			hint: "Add `tailwindcss-animate` to your plugins array — components depend on its animate-* utilities.",
		};
	}
	return { name: target, status: "pass" };
}

function checkRadixDeps(ctx: DoctorContext): Check[] {
	if (!fs.existsSync(ctx.componentsDir)) return [];
	const files = fs.readdirSync(ctx.componentsDir).filter((f) => /\.tsx?$/.test(f));
	const radixSpecs = new Set<string>();
	for (const f of files) {
		const content = fs.readFileSync(path.join(ctx.componentsDir, f), "utf-8");
		const matches = content.matchAll(/from\s+["'](@radix-ui\/[^"']+)["']/g);
		for (const m of matches) radixSpecs.add(m[1]);
	}
	return [...radixSpecs].sort().map((spec) => {
		const present = depPresent(ctx.pkg, spec);
		return {
			name: spec,
			status: present ? "pass" : "fail",
			hint: present ? undefined : `Install with \`${installCommand(detectPackageManager(ctx.cwd), [spec])}\`.`,
		};
	});
}

function depPresent(pkg: PackageJson | undefined, name: string): boolean {
	if (!pkg) return false;
	return Boolean(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name]);
}

/**
 * Find the consumer's source-file root. Prefer `src/` when present (Next.js
 * `--src-dir` convention); otherwise walk both `app/` and `components/`.
 * Returns the roots that exist, so `walkSourceFiles` skips missing paths.
 */
function sourceRoots(ctx: DoctorContext): string[] {
	const candidates = [
		path.join(ctx.cwd, "src"),
		path.join(ctx.cwd, "app"),
		path.join(ctx.cwd, "components"),
	];
	return candidates.filter((p) => fs.existsSync(p));
}

/**
 * Hand-rolled layout patterns that the registry already has a primitive
 * for. Each rule lists the file-level signal an agent typically writes
 * when reaching for ad-hoc Tailwind utilities instead of composition.
 * Severity is always `info` — the goal is to nudge, never to gate CI.
 */
const HAND_ROLLED_PATTERNS: ReadonlyArray<{
	name: string;
	test: (content: string) => boolean;
	suggestion: string;
}> = [
	{
		name: "space-y-* utility chain",
		test: (s) => (s.match(/space-y-/g) ?? []).length >= 3,
		suggestion: "Consider `<Stack gap='…'>` from @hex-core/components.",
	},
	{
		name: "responsive grid via breakpoint variants",
		test: (s) =>
			/grid-cols-/.test(s) && /\b(sm|md|lg|xl):grid-cols-/.test(s),
		suggestion: "Consider `<Grid cols='auto-fit' minColWidth='…'>` — replaces the breakpoint variants.",
	},
	{
		name: "dashed empty-state div",
		test: (s) => /border-dashed/.test(s) && /flex-col/.test(s),
		suggestion: "Consider the `<Empty>` primitive.",
	},
	{
		name: "hand-rolled timeline",
		test: (s) => /<ol\b/.test(s) && /absolute/.test(s) && /rounded-full/.test(s),
		suggestion: "Consider the `<Timeline>` block.",
	},
	{
		name: "rounded-full badge span",
		// All three classes present, order-independent — covers
		// `rounded-full border text-xs`, `text-xs rounded-full border`,
		// `border rounded-full text-xs px-2`, etc.
		test: (s) => /rounded-full/.test(s) && /\bborder\b/.test(s) && /\btext-xs\b/.test(s),
		suggestion: "Consider `<Badge>` or `<Tag>`.",
	},
];

/**
 * Pascal-case a component slug for symbol-name grepping. `code-block` → `CodeBlock`. Used to detect whether an installed component is rendered anywhere in the consumer's source tree. Note: renamed imports (`import { Card as Surface } from "@/components/ui/card"; <Surface/>`) won't match the JSX-symbol regex, but the companion import-path regex `from "…/<slug>"` still flags the file as a user — so the "installed but unused" check stays correct for the renamed case via the import-path signal, not this symbol signal.
 */
function slugToSymbol(slug: string): string {
	return slug
		.split("-")
		.map((p) => (p.length === 0 ? "" : p[0]?.toUpperCase() + p.slice(1)))
		.join("");
}

/**
 * Layout scans surfaced by `hex doctor --layout`.
 *
 * Scan A — installed-but-unused: for every component on disk under
 *   `components/ui/`, grep the consumer's source tree for at least one
 *   `<Symbol` JSX usage or `from "<…components alias…>/<slug>"` import.
 *   Emits an `info` finding for each component the user installed but
 *   never composed — the canonical case the real-session feedback hit
 *   (added `card` + `badge`, rolled raw `<div>`s anyway).
 *
 * Scan B — hand-rolled patterns: per-file regex pass for the five
 *   utility chains that a Hex Core primitive replaces (`space-y-*`,
 *   breakpoint `grid-cols-*`, dashed empty divs, ad-hoc timelines,
 *   `rounded-full border` badge spans). One `info` finding per file
 *   that triggers each rule.
 *
 * @param ctx - Doctor context (cwd + resolved components dir).
 * @returns Up to N `info` findings; never `fail`.
 */
function checkLayoutPatterns(ctx: DoctorContext): Check[] {
	const checks: Check[] = [];
	const roots = sourceRoots(ctx);
	if (roots.length === 0) return checks;

	const sourceFiles: string[] = [];
	for (const root of roots) {
		sourceFiles.push(...walkSourceFiles(root, [".ts", ".tsx", ".js", ".jsx"]));
	}
	// Read each file once — Scan B's per-pattern probes share the buffer.
	const sourceContents = new Map<string, string>();
	for (const file of sourceFiles) {
		try {
			sourceContents.set(file, fs.readFileSync(file, "utf-8"));
		} catch {
			// File disappeared between walk and read — skip.
		}
	}

	// Scan A: installed-but-unused components.
	if (fs.existsSync(ctx.componentsDir)) {
		const installed = fs
			.readdirSync(ctx.componentsDir)
			.filter((f) => /\.tsx?$/.test(f))
			.map((f) => f.replace(/\.tsx?$/, ""));
		for (const slug of installed) {
			const symbol = slugToSymbol(slug);
			// JSX usage: `<Symbol` or `<Symbol.` (compound components).
			const symbolRe = new RegExp(`<${symbol}\\b|<${symbol}\\.`);
			// Import: any path that ends in `/${slug}`. Tighter than `slug` alone
			// so we don't false-match a variable that happens to share the name.
			const importRe = new RegExp(`from\\s+["'][^"']*\\/${slug}["']`);
			let used = false;
			for (const [, content] of sourceContents) {
				if (symbolRe.test(content) || importRe.test(content)) {
					used = true;
					break;
				}
			}
			if (used) continue;
			checks.push({
				name: `installed but unused: ${slug}`,
				status: "info",
				hint: `<${symbol}> is in components/ui/ but no source file imports or renders it. Migrate ad-hoc markup to <${symbol}> or remove the component.`,
			});
		}
	}

	// Scan B: hand-rolled layout patterns.
	for (const [file, content] of sourceContents) {
		const rel = path.relative(ctx.cwd, file);
		for (const rule of HAND_ROLLED_PATTERNS) {
			if (rule.test(content)) {
				checks.push({
					name: `${rel}: ${rule.name}`,
					status: "info",
					hint: rule.suggestion,
				});
			}
		}
	}

	return checks;
}

/**
 * Pretty-print the check list for terminal consumption. Returns the exit
 * code the CLI should propagate (0 if every check passes or warns; 1 if
 * any check fails).
 */
export function reportDoctor(checks: Check[]): number {
	const labels = {
		pass: pc.green("[ok]  "),
		fail: pc.red("[FAIL]"),
		warn: pc.yellow("[warn]"),
		info: pc.cyan("[info]"),
	} as const;
	let failed = 0;
	console.log(pc.bold("Hex Core doctor"));
	for (const check of checks) {
		console.log(`  ${labels[check.status]} ${check.name}${check.hint ? `\n         ${pc.dim(check.hint)}` : ""}`);
		if (check.status === "fail") failed++;
	}
	console.log(failed === 0 ? `\n${pc.green("All checks passed.")}` : `\n${pc.red(`${failed} check${failed === 1 ? "" : "s"} failed.`)}`);
	return failed > 0 ? 1 : 0;
}
