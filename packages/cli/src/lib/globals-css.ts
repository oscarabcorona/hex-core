import * as fs from "node:fs";
import * as path from "node:path";
import type { FrameworkDetection } from "./detect-framework.js";
import { importSpecifiers } from "./import-specifiers.js";
import { resolveAlias } from "./resolve-alias.js";
import { walkSourceFiles } from "./walk-sources.js";

/** Where a web project's `globals.css` can be, in the order it is looked for. */
const LOCATIONS = [
	"src/app/globals.css",
	"app/globals.css",
	"src/styles/globals.css",
	"styles/globals.css",
	"src/globals.css",
	"globals.css",
] as const;

/**
 * Find the project's `globals.css`.
 * @param cwd - Project root
 * @returns Its path relative to `cwd`, or null when there is none
 */
export function findGlobalsCss(cwd: string): string | null {
	return LOCATIONS.find((file) => fs.existsSync(path.join(cwd, file))) ?? null;
}

/**
 * Where `hex init` writes `globals.css`. Next.js keeps it in the app folder,
 * or in `styles/` with the Pages Router, where a new `app/` folder would turn
 * the project into an App Router one. Other frameworks have no such place, so it goes next to the entry in `src/`.
 * @param cwd - Project root
 * @param framework - The detected framework
 * @returns A path relative to `cwd`
 */
export function globalsCssTarget(cwd: string, framework: FrameworkDetection): string {
	const existing = findGlobalsCss(cwd);
	if (existing) return existing;
	if (framework.kind === "next-pages") return framework.srcDir ? "src/styles/globals.css" : "styles/globals.css";
	const isNext = framework.kind === "next-app";
	const known = framework.kind !== "unknown";
	if (known && !isNext) return "src/globals.css";
	if (fs.existsSync(path.join(cwd, "src/app"))) return "src/app/globals.css";
	if (fs.existsSync(path.join(cwd, "app"))) return "app/globals.css";
	return !isNext && fs.existsSync(path.join(cwd, "src")) ? "src/globals.css" : "app/globals.css";
}

/** The entry file as it is on disk: a JavaScript project has `layout.js` where the hint says `layout.tsx`. */
function findEntry(cwd: string, entry: string): string | undefined {
	const stem = entry.replace(/\.[jt]sx?$/, "");
	return [entry, ...[".tsx", ".jsx", ".ts", ".js"].map((ext) => stem + ext)].find((file) =>
		fs.existsSync(path.join(cwd, file)),
	);
}

/**
 * Whether a source file imports the stylesheet. It compares paths, since
 * another file can also be called `globals.css`.
 */
function importsStylesheet(cwd: string, file: string, stylesheet: string): boolean {
	const target = path.join(cwd, stylesheet);
	return importSpecifiers(fs.readFileSync(file, "utf-8")).some((raw) => {
		const specifier = raw.replace(/\?.*$/, "");
		if (path.basename(specifier) !== path.basename(stylesheet)) return false;
		if (specifier.startsWith(".")) return path.resolve(path.dirname(file), specifier) === target;
		// An alias, a path from the root, or a path from a `src` baseUrl.
		return [resolveAlias(cwd, specifier), path.join(cwd, specifier), path.join(cwd, "src", specifier)].includes(target);
	});
}

/**
 * What the user still has to do to load the stylesheet, since one that nothing
 * imports has no effect. Any source file can import it: in Next.js that is
 * often a nested layout such as `app/[locale]/layout.tsx`.
 * @param cwd - Project root
 * @param entry - Entry file, relative to `cwd`, or null when it is not known
 * @param stylesheet - Stylesheet, relative to `cwd`
 * @returns The instruction to print, or null when the stylesheet is imported
 */
export function cssImportStep(cwd: string, entry: string | null, stylesheet: string): string | null {
	const sources = walkSourceFiles(cwd, [".tsx", ".jsx", ".ts", ".js"]);
	if (sources.some((file) => importsStylesheet(cwd, file, stylesheet))) return null;
	const found = entry === null ? undefined : findEntry(cwd, entry);
	if (found === undefined) {
		return `Import ${stylesheet} in your app's entry file, or the components have no colors.`;
	}
	const relative = path.relative(path.dirname(found), stylesheet).split(path.sep).join("/");
	const specifier = relative.startsWith(".") ? relative : `./${relative}`;
	return `Add \`import "${specifier}";\` to ${found}, or the components have no colors.`;
}
