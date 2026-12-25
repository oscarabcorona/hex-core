import * as fs from "node:fs";
import * as path from "node:path";
import type { Theme } from "@hex-core/registry";
import { generateGlobalsCss, themeToTailwindConfig } from "@hex-core/tokens";
import pc from "picocolors";
import { detectFramework, hasDep, readPackageJson, type PlatformKind } from "../lib/detect-framework.js";
import { detectTailwind, findTailwindConfig, type TailwindVersion } from "../lib/detect-tailwind.js";
import { isErrnoException, writeFileSafely } from "../lib/fs-errors.js";
import { emitTailwindV3Config } from "../lib/emit-tailwind-config.js";
import { requireTheme } from "../lib/find-theme.js";
import { cssImportStep, globalsCssTarget } from "../lib/globals-css.js";
import {
	BUILD_CSS_SCRIPT,
	ensureBuildCssScript,
	ensureViteTailwind,
	HTML_BASE_CSS,
	HTML_CLI_OUTPUT,
	HTML_STYLESHEET,
	type HtmlBuild,
	htmlPeerDeps,
} from "../lib/html-template.js";
import {
	emitNativeTailwindConfig,
	entryImportsGlobalsCss,
	nativePeerDeps,
	nativeTemplateFiles,
	writeNativeTemplate,
	type TemplateWrite,
} from "../lib/native-template.js";
import { writeMcpEntry } from "../lib/mcp-config.js";
import {
	type DependencyConflict,
	detectPackageManager,
	findConflictingDeps,
	installCommand,
} from "../lib/package-manager.js";
import { printSkillsHint } from "../lib/post-install.js";
import { detectSrcLayout } from "../lib/resolve-alias.js";
import { resolvePlatform } from "../lib/resolve-platform.js";
import { runInstall } from "../lib/run-install.js";
import { runDoctor } from "./doctor.js";

/** URL of the live Hex Core token-tweaking studio. Surfaced in hex.config.json + post-init output so agents discover it. */
const STUDIO_URL = "https://hex-core.dev/studio";

/** Per-target overwrite set. `--overwrite` (no value) → "all". */
export type OverwriteTargets = Set<
	"globals.css" | "tailwind.config.ts" | "global.css" | "tailwind.config.js" | "hex.css" | "all"
>;

export interface InitOptions {
	theme: string;
	/**
	 * Either a boolean (legacy: `true` = replace everything, `false` = skip)
	 * or a typed `Set` of specific files to replace. Boolean form keeps
	 * older programmatic callers and tests working.
	 */
	overwrite?: boolean | OverwriteTargets;
	install?: boolean;
	/** When true, skip writes and exit non-zero if alias drift is detected. CI use. */
	check?: boolean;
	/**
	 * When true, write the @hex-core/mcp server entry into the consumer's
	 * MCP config (creates `.mcp.json` at repo root if no file exists yet;
	 * otherwise merges into `.cursor/mcp.json` / `.continue/config.json`).
	 *
	 * Defaults to false: `.mcp.json` is commit-tracked and auto-loaded by
	 * Claude Code, so `hex init` requires explicit opt-in (`--mcp`) before
	 * adding a server entry. Sensitive-surface writes don't happen by
	 * accident.
	 */
	mcp?: boolean;
	/**
	 * Which render target to scaffold. Omitted means "ask the project":
	 * an Expo or React Native app gets the native template, everything else
	 * the web one.
	 */
	platform?: PlatformKind;
}

/** What the summary prints for each {@link ConfigWrite} outcome. */
const CONFIG_WRITE_MESSAGE: Record<ConfigWrite, string> = {
	created: "Created hex.config.json",
	updated: "Updated hex.config.json (recorded platform)",
	unchanged: "hex.config.json already existed — left in place.",
};

/** URL of the @hex-core/mcp manual-install docs. Surfaced when --mcp is off. */
const MCP_DOCS_URL = "https://hex-core.dev/docs/mcp";

function shouldOverwrite(
	value: boolean | OverwriteTargets | undefined,
	target: "globals.css" | "tailwind.config.ts",
): boolean {
	if (!value) return false;
	if (value === true) return true;
	return value.has("all") || value.has(target);
}

/**
 * Parse a comma-separated `--overwrite` value into the typed target set.
 * Bare `--overwrite` (no value) becomes `{"all"}` for backwards compat
 * with `@hex-core/cli@0.4.x`.
 */
export function parseOverwriteFlag(raw: string | boolean | undefined): OverwriteTargets | undefined {
	if (raw === undefined || raw === false) return undefined;
	if (raw === true || raw === "") return new Set(["all"]);
	const set: OverwriteTargets = new Set();
	// The native template writes different filenames from the web one
	// (`global.css`, `tailwind.config.js`), so both spellings are accepted —
	// otherwise no targeted value could ever name a native file.
	const known = ["all", "globals.css", "tailwind.config.ts", "global.css", "tailwind.config.js", "hex.css"] as const;
	for (const part of String(raw).split(",")) {
		const trimmed = part.trim();
		const match = known.find((target) => target === trimmed);
		if (match) {
			set.add(match);
		} else {
			console.error(`Unknown --overwrite target: "${trimmed}". Use one of: ${known.join(", ")}.`);
			process.exit(1);
		}
	}
	return set;
}

/**
 * Initialize a new Hex Core project.
 *
 * Writes `hex.config.json` plus a `globals.css` shaped to the consumer's
 * detected Tailwind version, and (for v3) a `tailwind.config.ts`. Prints
 * the exact peer-dep install line the user still needs to run.
 *
 * `--check` mode runs the doctor and exits non-zero on drift without
 * touching any files. Designed for CI / pre-commit hooks.
 *
 * @param options.theme - The theme preset to scaffold from.
 * @param options.overwrite - Set of targets to replace; undefined means skip-if-exists.
 * @param options.check - When true, only verify state; never write.
 */
export async function initProject(options: InitOptions) {
	const cwd = process.cwd();
	const configPath = path.join(cwd, "hex.config.json");
	const detection = detectFramework(cwd);
	// Same resolution chain as `hex add`: explicit flag, then the platform
	// recorded in hex.config.json, then detection. Reading detection directly
	// meant a second `hex init` on a project pinned to native could rewrite it
	// back to the web scaffold — the exact drift the config field exists to stop.
	const platform = resolvePlatform(cwd, options.platform).platform;
	const tailwind = detectTailwind(cwd);

	if (options.check) {
		const checks = await runDoctor(cwd);
		const failed = checks.filter((c) => c.status === "fail").length;
		const warned = checks.filter((c) => c.status === "warn").length;
		console.log(`hex init --check: ${failed} fail, ${warned} warn.`);
		for (const c of checks) {
			if (c.status === "fail" || c.status === "warn") {
				console.log(`  [${c.status}] ${c.name}${c.hint ? ` — ${c.hint}` : ""}`);
			}
		}
		process.exit(failed > 0 ? 1 : 0);
	}

	if (platform === "native") {
		await initNativeProject(cwd, options, detection);
		return;
	}
	if (platform === "html") {
		await initHtmlProject(cwd, options);
		return;
	}

	if (tailwind.version === "missing") {
		console.error("tailwindcss is not installed in this project.");
		console.error("Install Tailwind first, then re-run hex init:");
		const manager = detectPackageManager(cwd);
		console.error(`  ${installCommand(manager, ["tailwindcss@^4", "@tailwindcss/postcss"], true)}   # for Tailwind v4 (recommended)`);
		console.error(`  ${installCommand(manager, ["tailwindcss@^3", "postcss", "autoprefixer"], true)}  # for Tailwind v3`);
		process.exit(1);
	}

	// Before anything is written, so a typo leaves no files behind.
	const theme = await requireTheme(options.theme);

	const srcLayout = detectSrcLayout(cwd);
	const wroteConfig = writeHexConfig(configPath, options.theme);
	const cssTarget = globalsCssTarget(cwd, detection);
	const wroteCss = writeFileSafely(
		path.join(cwd, cssTarget),
		generateGlobalsCss(theme, { target: tailwind.version === "v4" ? "v4" : "v3" }),
		shouldOverwrite(options.overwrite, "globals.css"),
	);
	const twConfig =
		tailwind.version === "v3"
			? writeTailwindConfig(cwd, theme, shouldOverwrite(options.overwrite, "tailwind.config.ts"))
			: null;

	const peerDeps = peerDepsFor(tailwind.version);
	const installResult = await maybeInstall(cwd, peerDeps, options.install ?? true);

	printSummary({
		wroteConfig,
		wroteCss,
		twConfig,
		tailwindVersion: tailwind.version,
		tailwindRange: tailwind.rawRange,
		cssTarget,
		cssImport: cssImportStep(cwd, detection.kind === "unknown" ? null : detection.entryHint, cssTarget),
		peerDeps,
		installed: installResult,
		srcLayout,
		mcp: options.mcp,
	});
}

/**
 * What `writeHexConfig` did, so the summary can say it accurately.
 *
 * A boolean could not: merging `platform` into an existing config rewrote
 * the file and reported `true`, which printed "Created hex.config.json" over
 * a file that already existed.
 */
type ConfigWrite = "created" | "updated" | "unchanged";

/**
 * The aliases a new config starts with.
 * @param html - Whether the project is plain HTML, which has no `@/` path
 * @returns The `aliases` field
 */
function defaultAliases(html: boolean): { components: string; lib: string } {
	return html ? { components: "components", lib: "lib" } : { components: "@/components", lib: "@/lib" };
}

/**
 * Add `platform` to an existing `hex.config.json` when it is missing or wrong.
 *
 * Deliberately narrow: it touches that field and the ones that follow from
 * it, and leaves every other setting the user has (aliases, theme) exactly
 * as it was.
 * @param configPath - Absolute path to `hex.config.json`
 * @param platform - The platform this init resolved to
 * @returns Whether the file was rewritten
 */
function mergePlatformIntoConfig(configPath: string, platform: PlatformKind): ConfigWrite {
	try {
		const raw: unknown = JSON.parse(fs.readFileSync(configPath, "utf-8"));
		if (typeof raw !== "object" || raw === null) return "unchanged";
		const config: Record<string, unknown> = { ...raw };
		if (config.platform === platform) return "unchanged";
		config.platform = platform;
		if (platform === "native") config.styling = "nativewind";
		// The fields below only mean something on one side of the HTML/React
		// line, so they change when the project crosses it and not otherwise.
		// Aliases move only if they are still the other side's defaults.
		if (platform === "html" || config.framework === "html") {
			const html = platform === "html";
			config.framework = html ? "html" : "react";
			config.typescript = !html;
			if (JSON.stringify(config.aliases) === JSON.stringify(defaultAliases(!html))) config.aliases = defaultAliases(html);
		}
		fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
		return "updated";
	} catch {
		// A malformed config is the user's to fix; never overwrite it.
		return "unchanged";
	}
}

/**
 * Whether one template file (native or HTML) may be replaced.
 *
 * Mirrors {@link shouldOverwrite} on the web path, but matches on the file's
 * own basename so `--overwrite global.css` names something real.
 * @param value - The parsed `--overwrite` flag
 * @param filePath - Cwd-relative path of the file about to be written
 * @returns True when the file may be replaced
 */
function shouldOverwriteByName(
	value: boolean | OverwriteTargets | undefined,
	filePath: string,
): boolean {
	if (!value) return false;
	if (value === true) return true;
	if (value.has("all")) return true;
	const base = path.basename(filePath);
	for (const target of value) {
		if (target === base) return true;
	}
	return false;
}

/**
 * Scaffold a React Native project: the NativeWind config chain plus the
 * token stylesheet, written from the same `@hex-core/tokens` functions the
 * web path uses.
 *
 * Deliberately does not edit the app's entry file. Rewriting someone's root
 * layout is the kind of silent change that breaks a working app, so the
 * summary prints the one import line to add instead.
 * @param cwd - Project root
 * @param options - The init options, for theme / overwrite / install
 * @param detection - Detected framework, for the entry hint and layout
 */
async function initNativeProject(
	cwd: string,
	options: InitOptions,
	detection: ReturnType<typeof detectFramework>,
): Promise<void> {
	const tokens = await import("@hex-core/tokens");
	const themeData = await requireTheme(options.theme);

	const files = nativeTemplateFiles(
		`${tokens.generateGlobalsCssNative(themeData)}\n`,
		emitNativeTailwindConfig(tokens.themeToTailwindConfig(themeData)),
		detection,
		isEsmProject(cwd),
	);
	// Per-file, matching the web path: `--overwrite global.css` must replace
	// that one file rather than silently doing nothing and then telling the
	// user to pass the flag they just passed.
	const writes = writeNativeTemplate(cwd, files, (filePath) =>
		shouldOverwriteByName(options.overwrite, filePath),
	);

	const wroteConfig = writeHexConfig(path.join(cwd, "hex.config.json"), options.theme, "native");
	const peerDeps = nativePeerDeps(detection.kind === "react-native");
	const installed = await maybeInstall(cwd, peerDeps, options.install ?? true);

	printNativeSummary({
		detection,
		writes,
		wroteConfig,
		installed,
		peerDeps,
		conflicts: findConflictingDeps(cwd, peerDeps),
		entryHasImport: entryImportsGlobalsCss(cwd, detection.entryHint),
	});

	// `--mcp` was accepted and then silently ignored on this path, so the flag
	// did nothing on a native project and said nothing about it.
	reportMcpWiring(options.mcp === true);
}

/**
 * Scaffold a plain HTML + Tailwind v4 project: `hex.css` with the theme
 * tokens, the build step that compiles it, and `hex.config.json`.
 *
 * Like the native path, it never edits the page itself: the summary prints
 * the stylesheet line to add to `<head>`.
 * @param cwd - Project root
 * @param options - The init options, for theme / overwrite / install
 */
async function initHtmlProject(cwd: string, options: InitOptions): Promise<void> {
	const tokens = await import("@hex-core/tokens");
	const themeData = await requireTheme(options.theme);

	const cssPath = path.join(cwd, HTML_STYLESHEET);
	const overwriteCss = shouldOverwriteByName(options.overwrite, HTML_STYLESHEET);
	const themeCss = tokens.generateGlobalsCss(themeData, { target: "v4" });
	let keptCss = false;
	try {
		// `wx` fails when the file is there, so it can never be replaced by accident.
		fs.writeFileSync(cssPath, `${themeCss.trimEnd()}\n${HTML_BASE_CSS}`, { flag: overwriteCss ? "w" : "wx" });
	} catch (error) {
		if (!isErrnoException(error) || error.code !== "EEXIST") throw error;
		keptCss = true;
	}

	const pkg = readPackageJson(cwd);
	const usesVite = pkg !== null && hasDep(pkg, "vite");
	const build: HtmlBuild = usesVite ? "vite" : "cli";
	const vite = usesVite ? ensureViteTailwind(cwd) : null;
	const script = usesVite ? null : ensureBuildCssScript(cwd);

	const wroteConfig = writeHexConfig(path.join(cwd, "hex.config.json"), options.theme, "html");
	const peerDeps = htmlPeerDeps(build);
	const installed = pkg !== null
		? await maybeInstall(cwd, peerDeps, options.install ?? true)
		: { ran: false, skipped: peerDeps, installed: [], manager: "(no package.json)" };

	console.log(`\n${pc.green("✓")} Hex Core initialized for HTML + Tailwind v4.\n`);
	console.log(`  ${keptCss ? `${HTML_STYLESHEET} already existed — left in place (pass --overwrite hex.css to replace).` : `Wrote ${HTML_STYLESHEET} (Tailwind v4 + theme tokens)`}`);
	console.log(`  ${CONFIG_WRITE_MESSAGE[wroteConfig]}`);
	if (vite?.kind === "created") console.log(`  Wrote ${vite.file} with the Tailwind plugin`);
	if (vite?.kind === "present") console.log(`  ${vite.file} already loads @tailwindcss/vite`);
	if (script === "unreadable") console.log("  package.json is not valid JSON, so it was left alone; fix it to add a build:css script");
	if (script === "added") console.log(`  Added a build:css script to package.json`);
	if (installed.exitCode !== undefined && installed.exitCode !== 0) {
		console.log(`\n  The install exited with code ${installed.exitCode}. Run it yourself: ${installCommand(detectPackageManager(cwd), installed.installed, true)}`);
	} else if (installed.ran) console.log(`  Installed ${installed.installed.join(", ")}`);
	else if (installed.skipped.length > 0) console.log(`\n  Install: ${installCommand(detectPackageManager(cwd), installed.skipped, true)}`);

	console.log("\nNext steps:");
	if (vite?.kind === "manual") {
		console.log(`  Add the Tailwind plugin to ${vite.file}:`);
		console.log('    import tailwindcss from "@tailwindcss/vite";');
		console.log("    plugins: [tailwindcss()],");
	}
	if (build === "vite") {
		console.log(`  Link the stylesheet in the <head> of index.html:`);
		console.log(`    <link rel="stylesheet" href="/${HTML_STYLESHEET}" />`);
	} else {
		console.log(script === "no-package-json" || script === "unreadable" ? `  Compile the stylesheet:\n    npx @tailwindcss/cli ${BUILD_CSS_SCRIPT.replace(/^tailwindcss /, "")}` : "  Compile the stylesheet: npm run build:css (add --watch while you work)");
		console.log(`  Link it in the <head> of every page:`);
		console.log(`    <link rel="stylesheet" href="/${HTML_CLI_OUTPUT}" />`);
	}
	console.log("  Then add components: hex add button dialog tabs");
	console.log(pc.dim("  Each one installs as components/hex/<name>.html (copy the markup you need) plus a .js file where it needs behavior."));

	reportMcpWiring(options.mcp === true);
}

/**
 * Wire `@hex-core/mcp` into the consumer's AI-tool config and report what
 * happened. Opt-in: `.mcp.json` is commit-tracked and auto-loaded, so
 * `hex init` never writes it without `--mcp`.
 *
 * Shared by the web and native paths — it was inline in the web summary
 * only, which is how the native path came to accept the flag and drop it.
 * @param requested - Whether `--mcp` was passed
 */
function reportMcpWiring(requested: boolean): void {
	if (!requested) {
		console.log(`\nTip: pass --mcp to wire @hex-core/mcp into your AI tool, or see ${MCP_DOCS_URL}`);
		return;
	}
	const result = writeMcpEntry(process.cwd());
	if (result.wrote) {
		console.log(`\nWrote @hex-core/mcp entry to ${result.target}.`);
		console.log(`  Restart your AI session to pick it up.`);
	} else if (result.alreadyConfigured) {
		console.log(`\n@hex-core/mcp already configured in ${result.target} — skipping.`);
	} else if (result.malformed) {
		console.log(`\nWarning: ${result.target} isn't valid JSON, or its mcpServers isn't an object, so it was left as it is.`);
		console.log(`  Fix the file and re-run \`hex init --mcp\`.`);
	}
}

/**
 * Whether the consumer's `package.json` declares `"type": "module"`.
 *
 * Decides the extension for the three CommonJS configs the native scaffold
 * writes; in an ESM project a `.js` file is an ES module and Metro fails
 * with "require is not defined in ES module scope".
 * @param cwd - Project root
 * @returns True when the project is ESM by default
 */
function isEsmProject(cwd: string): boolean {
	const pkgPath = path.join(cwd, "package.json");
	if (!fs.existsSync(pkgPath)) return false;
	try {
		const raw: unknown = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
		return typeof raw === "object" && raw !== null && "type" in raw && raw.type === "module";
	} catch {
		return false;
	}
}

interface NativeSummaryParams {
	detection: ReturnType<typeof detectFramework>;
	writes: TemplateWrite[];
	wroteConfig: ConfigWrite;
	installed: MaybeInstallResult;
	peerDeps: string[];
	/** Deps the project already has at an incompatible major; never silently skipped. */
	conflicts: DependencyConflict[];
	entryHasImport: boolean;
}

/**
 * Report what the native scaffold wrote and what the user still has to do.
 * @param p - {@link NativeSummaryParams}
 */
function printNativeSummary(p: NativeSummaryParams): void {
	console.log(`Detected ${p.detection.label}.`);
	console.log(CONFIG_WRITE_MESSAGE[p.wroteConfig]);
	for (const write of p.writes) {
		console.log(write.skipped ? `Skipped ${write.path} (already exists; pass --overwrite to replace).` : `Wrote ${write.path}`);
	}

	if (p.installed.manager === "(skipped)") {
		console.log(`\nSkipping auto-install (--no-install). Run yourself:`);
		console.log(`  npx expo install ${p.peerDeps.map((spec) => (spec.includes("^") ? `"${spec}"` : spec)).join(" ")}`);
	} else if (p.installed.exitCode !== undefined && p.installed.exitCode !== 0) {
		console.log(`\nPeer-dep install via ${p.installed.manager} exited with code ${p.installed.exitCode}.`);
		console.log(`  Prefer \`npx expo install\` on an Expo project — it picks versions your SDK supports.`);
	}

	// A version conflict is dropped from the install list rather than majoring
	// the project down, which is right — but silence turns it into an unstyled
	// app with no explanation. NativeWind 4 cannot load a Tailwind v4 config.
	if (p.conflicts.length > 0) {
		console.log("");
		console.log(pc.bold("Version conflicts — not installed, and they will break the build:"));
		for (const c of p.conflicts) {
			console.log(`  ${c.name}: this scaffold needs ${c.required}, your project declares ${c.installed}`);
		}
		console.log(pc.dim("  Resolve these before `hex add`, or the components render unstyled."));
	}

	console.log("");
	if (!p.entryHasImport) {
		console.log(pc.bold("One manual step:"));
		console.log(`  Add \`import "./global.css";\` to ${p.detection.entryHint}`);
	}
	console.log(`  Mount <PortalHost /> from @rn-primitives/portal in ${p.detection.entryHint} before adding overlay components.`);
	console.log("\nNext: hex add button text card");
	console.log(pc.dim("On a native project `hex add button` installs the native-button item."));
	printSkillsHint(process.cwd());
}

function peerDepsFor(version: TailwindVersion): string[] {
	if (version === "v4") return ["clsx", "tailwind-merge", "class-variance-authority", "tw-animate-css"];
	return ["clsx", "tailwind-merge", "class-variance-authority", "tailwindcss-animate"];
}

interface MaybeInstallResult {
	ran: boolean;
	skipped: string[];
	installed: string[];
	exitCode?: number;
	manager: string;
}

async function maybeInstall(cwd: string, peerDeps: string[], install: boolean): Promise<MaybeInstallResult> {
	if (!install) return { ran: false, skipped: peerDeps, installed: [], manager: "(skipped)" };
	const result = await runInstall(peerDeps, { cwd });
	// The summary still prints, but scripts and agents must see the failure.
	if (result.exitCode) process.exitCode = 1;
	return {
		ran: result.installed.length > 0,
		skipped: result.skipped,
		installed: result.installed,
		exitCode: result.exitCode,
		manager: result.manager,
	};
}

function writeHexConfig(configPath: string, theme: string, platform: PlatformKind = "web"): ConfigWrite {
	const html = platform === "html";
	const config = {
		// React Native is still React — `platform` is the axis that changes.
		// An HTML project has no framework at all.
		framework: html ? "html" : "react",
		platform,
		styling: platform === "native" ? "nativewind" : "tailwind",
		typescript: !html,
		theme,
		// An HTML page has no `@/` path alias to resolve: items install under
		// `components/hex/` at the project root.
		aliases: defaultAliases(html),
		// Surfaces the live token-tweaking studio in the file an agent
		// reads first. Pairs with the post-init `Theme tweaking:` line.
		studio: STUDIO_URL,
	};

	// Exclusive create rather than "check, then write": `wx` fails with
	// EEXIST if the file appears between the two, so a config written by a
	// concurrent run is never silently overwritten.
	let handle: number;
	try {
		handle = fs.openSync(configPath, "wx");
	} catch (error) {
		if (isErrnoException(error) && error.code === "EEXIST") {
			// An existing config used to mean "leave it alone entirely", which
			// silently dropped `platform` on a re-run. Every later `hex add`
			// then fell back to detection — fine for Expo, wrong for a bare
			// React Native app in a monorepo where `react-native` is hoisted
			// rather than declared. Merge the field in instead.
			return mergePlatformIntoConfig(configPath, platform);
		}
		throw error;
	}
	try {
		fs.writeFileSync(handle, JSON.stringify(config, null, 2));
	} finally {
		fs.closeSync(handle);
	}
	return "created";
}

/** What happened to the Tailwind v3 config. */
interface TailwindConfigResult {
	/** The file Tailwind loads. */
	file: string;
	wrote: boolean;
	/** What the user must add to a config of their own, when it lacks it. */
	merge: string | null;
}

/**
 * Write `tailwind.config.ts`, unless the project has a config Tailwind would
 * load before it: then the new file would do nothing.
 * @param cwd - Project root
 * @param theme - The theme to map
 * @param overwrite - Whether an existing `tailwind.config.ts` may be replaced
 * @returns What was written, or what the user has to merge
 */
function writeTailwindConfig(cwd: string, theme: Theme, overwrite: boolean): TailwindConfigResult {
	const content = emitTailwindV3Config(themeToTailwindConfig(theme));
	const existing = findTailwindConfig(cwd);
	if (existing !== null && existing !== "tailwind.config.ts") {
		const current = fs.readFileSync(path.join(cwd, existing), "utf8");
		const done = current.includes("tailwindcss-animate") && current.includes("var(--background)");
		return { file: existing, wrote: false, merge: done ? null : content };
	}
	const file = "tailwind.config.ts";
	return { file, wrote: writeFileSafely(path.join(cwd, file), content, overwrite), merge: null };
}

interface SummaryParams {
	wroteConfig: ConfigWrite;
	wroteCss: boolean;
	/** Null on Tailwind v4, which needs no config file. */
	twConfig: TailwindConfigResult | null;
	tailwindVersion: TailwindVersion;
	tailwindRange?: string;
	cssTarget: string;
	/** How to load the stylesheet, or null when the project already does. */
	cssImport: string | null;
	peerDeps: string[];
	installed: MaybeInstallResult;
	srcLayout: boolean;
	/**
	 * When false, skip the MCP-server config write. Threaded through from
	 * `InitOptions.mcp` so the summary can honor `--no-mcp` without re-reading
	 * the caller's options shape.
	 */
	mcp?: boolean;
}

function printSummary(p: SummaryParams) {
	const versionTag = `Tailwind ${p.tailwindVersion}${p.tailwindRange ? ` (${p.tailwindRange})` : ""}`;
	console.log(`Detected ${versionTag}.`);
	if (p.srcLayout) {
		console.log(pc.dim(`Detected src/ layout — components will be written under src/components/.`));
	}
	console.log(CONFIG_WRITE_MESSAGE[p.wroteConfig]);
	console.log(
		p.wroteCss
			? `Wrote ${p.cssTarget}`
			: `Skipped ${p.cssTarget} (already exists; pass --overwrite=globals.css to replace).`,
	);
	if (p.twConfig?.wrote) {
		console.log(`Wrote ${p.twConfig.file}`);
	} else if (p.twConfig?.merge) {
		console.log(`\nLeft ${p.twConfig.file} as it is. Merge darkMode, theme.extend and plugins from this into it:\n`);
		console.log(p.twConfig.merge);
	} else if (p.twConfig) {
		const how = p.twConfig.file === "tailwind.config.ts" ? "; pass --overwrite=tailwind.config.ts to replace" : "";
		console.log(`Skipped ${p.twConfig.file} (already exists${how}).`);
	}
	if (p.cssImport) {
		console.log(pc.bold("\nOne manual step:"));
		console.log(`  ${p.cssImport}`);
	}

	if (!p.installed.ran && p.installed.installed.length === 0 && p.installed.skipped.length === p.peerDeps.length && p.installed.exitCode === undefined && p.installed.manager !== "(skipped)") {
		console.log(`Peer deps already present: ${p.peerDeps.join(", ")}`);
	} else if (p.installed.manager === "(skipped)") {
		console.log(`\nSkipping auto-install (--no-install). Run yourself:`);
		console.log(`  ${installCommand(detectPackageManager(process.cwd()), p.peerDeps)}`);
	} else if (p.installed.exitCode !== undefined && p.installed.exitCode !== 0) {
		console.log(`\nPeer-dep install via ${p.installed.manager} exited with code ${p.installed.exitCode}.`);
		console.log(`Run yourself: ${installCommand(detectPackageManager(process.cwd()), p.installed.installed)}`);
	}

	// Wire @hex-core/mcp into the consumer's AI-tool config (Claude Code
	// `.mcp.json` / Cursor / Continue) so list_themes / get_theme /
	// customize_component are reachable from the agent that just installed
	// the registry. Opt-in only: `.mcp.json` is commit-tracked and
	// auto-loaded, so `hex init` doesn't write it without `--mcp`.
	reportMcpWiring(p.mcp === true);

	console.log("\nNext: hex add button input label");
	console.log(`Theme tweaking: ${STUDIO_URL} — copy the payload back into your AI session.`);
	printSkillsHint(process.cwd());
}
