import * as fs from "node:fs";
import * as path from "node:path";
import { isErrnoException } from "./fs-errors.js";

/**
 * What `hex init --platform html` sets up: a Tailwind v4 stylesheet with
 * the Hex tokens, and the one build step that turns it into CSS.
 *
 * Two shapes, chosen by whether the project already uses Vite:
 *
 * - **Vite**: `@tailwindcss/vite` in `vite.config.*`, and `hex.css` linked
 *   from `index.html`; Vite compiles it on every dev reload and build.
 * - **Anything else** (a folder of pages, another bundler): the Tailwind CLI,
 *   through a `build:css` script that writes `dist/hex.css`.
 *
 * Tailwind finds the classes itself: v4 scans every file in the project
 * that git does not ignore, `components/hex/*.html` included.
 */

/** The stylesheet `hex init` writes: Tailwind, the animation utilities and the theme tokens. */
export const HTML_STYLESHEET = "hex.css";

/**
 * Rules appended to {@link HTML_STYLESHEET} that only markup needs.
 *
 * `color-scheme` makes what the browser draws itself (a native select's
 * option list, scrollbars) follow the theme. The Shiki rules apply the
 * per-token colors a highlighted code block carries as variables.
 */
export const HTML_BASE_CSS = `
/* Native controls and scrollbars follow the theme. */
:root {
  color-scheme: light;
}
.dark {
  color-scheme: dark;
}

/* Token colors for highlighted code blocks. */
[data-shiki] span {
  color: var(--shiki-light);
}
.dark [data-shiki] span {
  color: var(--shiki-dark);
}
`;

/** Where the Tailwind CLI writes the compiled stylesheet. */
export const HTML_CLI_OUTPUT = "dist/hex.css";

/** How the project will compile `hex.css`. */
export type HtmlBuild = "vite" | "cli";

/**
 * The npm packages each build needs.
 * @param build - How the project compiles CSS
 * @returns Package names to install
 */
export function htmlPeerDeps(build: HtmlBuild): string[] {
	return ["tailwindcss", build === "vite" ? "@tailwindcss/vite" : "@tailwindcss/cli", "tw-animate-css"];
}

/** The `vite.config.js` written when the project has none. */
export const VITE_CONFIG = `import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [tailwindcss()],
});
`;

/**
 * Every config name Vite looks for, in its own order. Missing one would
 * write a `vite.config.js` that Vite picks over the project's real config.
 */
const VITE_CONFIG_FILES = [
	"vite.config.js",
	"vite.config.mjs",
	"vite.config.ts",
	"vite.config.cjs",
	"vite.config.mts",
	"vite.config.cts",
];

/** The `build:css` script added to package.json for the CLI build. */
export const BUILD_CSS_SCRIPT = `tailwindcss -i ./${HTML_STYLESHEET} -o ./${HTML_CLI_OUTPUT}`;

/** What happened to the Vite config. */
export type ViteConfigResult =
	| { kind: "created"; file: string }
	| { kind: "present"; file: string }
	| { kind: "manual"; file: string };

/**
 * Make sure Vite runs the Tailwind plugin.
 *
 * Writes `vite.config.js` when the project has no config. An existing
 * config is never edited: rewriting someone's build file is how a working
 * setup breaks, so the caller prints the two lines to add instead.
 * @param cwd - Project root
 * @returns Whether a config was created, already had the plugin, or needs a manual edit
 */
export function ensureViteTailwind(cwd: string): ViteConfigResult {
	const existing = VITE_CONFIG_FILES.find((f) => fs.existsSync(path.join(cwd, f)));
	if (existing === undefined) {
		fs.writeFileSync(path.join(cwd, "vite.config.js"), VITE_CONFIG, { flag: "wx" });
		return { kind: "created", file: "vite.config.js" };
	}
	const source = fs.readFileSync(path.join(cwd, existing), "utf8");
	return source.includes("@tailwindcss/vite") ? { kind: "present", file: existing } : { kind: "manual", file: existing };
}

/** What happened to the `build:css` script. */
export type BuildScriptResult = "added" | "present" | "no-package-json" | "unreadable";

/**
 * Add `build:css` to package.json when it has none.
 * @param cwd - Project root
 * @returns Whether the script was added, was already there, or could not be
 *   added because package.json is missing or not valid JSON
 */
export function ensureBuildCssScript(cwd: string): BuildScriptResult {
	const pkgPath = path.join(cwd, "package.json");
	let source: string;
	try {
		source = fs.readFileSync(pkgPath, "utf8");
	} catch (error) {
		if (isErrnoException(error) && error.code === "ENOENT") return "no-package-json";
		throw error;
	}
	let raw: unknown;
	try {
		raw = JSON.parse(source);
	} catch {
		// A malformed package.json is the user's to fix; never overwrite it.
		return "unreadable";
	}
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return "unreadable";
	const pkg: Record<string, unknown> = { ...raw };
	const scripts: Record<string, unknown> =
		typeof pkg.scripts === "object" && pkg.scripts !== null ? { ...pkg.scripts } : {};
	if (typeof scripts["build:css"] === "string") return "present";
	scripts["build:css"] = BUILD_CSS_SCRIPT;
	pkg.scripts = scripts;
	fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, /^([ \t]+)"/m.exec(source)?.[1] ?? 2)}\n`);
	return "added";
}
