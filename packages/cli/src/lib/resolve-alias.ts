import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Resolve a `hex.config.json` alias (e.g. `"@/components"`) to the
 * absolute filesystem path the consumer's project actually writes to.
 *
 * Resolution order:
 * 1. `./foo` and `/abs/foo` are returned literally (no tsconfig involved).
 * 2. `@/<rest>`, `~/<rest>` or any other prefix uses the matching
 *    `<prefix>/*` key of `tsconfig.json#compilerOptions.paths`, following
 *    `extends` and, when there are no paths, `references`.
 * 3. If tsconfig has no `@/*` mapping, fall back to a `src/` heuristic:
 *    if `<cwd>/src/app` or `<cwd>/src/components` exists, treat `@/` as
 *    `src/`. Otherwise treat `@/` as the project root.
 *
 * This mirrors what every Next.js `--src-dir` and Vite `@/`-aliased
 * project actually means by the convention.
 */

interface CompilerOptions {
	baseUrl?: string;
	paths?: Record<string, string[]>;
}

interface RawTsconfig {
	extends?: string | string[];
	references?: { path?: string }[];
	compilerOptions?: CompilerOptions;
}

const tsconfigCache = new Map<string, RawTsconfig | null>();
const aliasRootCache = new Map<string, string>();

/** Strip line comments, block comments, and trailing commas from a JSONC
 * string. tsconfig.json officially permits all three. */
function stripJsonc(input: string): string {
	let out = "";
	let i = 0;
	const n = input.length;
	while (i < n) {
		const ch = input[i];
		const next = input[i + 1];
		// String literal — copy through, handling escape sequences.
		if (ch === '"') {
			out += ch;
			i++;
			while (i < n) {
				const c = input[i];
				out += c;
				if (c === "\\" && i + 1 < n) {
					out += input[i + 1];
					i += 2;
					continue;
				}
				i++;
				if (c === '"') break;
			}
			continue;
		}
		if (ch === "/" && next === "/") {
			while (i < n && input[i] !== "\n") i++;
			continue;
		}
		if (ch === "/" && next === "*") {
			i += 2;
			while (i < n && !(input[i] === "*" && input[i + 1] === "/")) i++;
			i += 2;
			continue;
		}
		out += ch;
		i++;
	}
	// Trailing commas before `]` or `}`.
	return out.replace(/,(\s*[}\]])/g, "$1");
}

function readTsconfig(file: string): RawTsconfig | null {
	if (tsconfigCache.has(file)) return tsconfigCache.get(file) ?? null;
	let parsed: RawTsconfig | null;
	try {
		const raw = fs.readFileSync(file, "utf-8");
		parsed = JSON.parse(stripJsonc(raw)) as RawTsconfig;
	} catch {
		parsed = null;
	}
	tsconfigCache.set(file, parsed);
	return parsed;
}

interface ResolvedPath {
	target: string;
	/** Absolute path the target is resolved against — the baseUrl of the
	 * tsconfig file that defined this `paths` entry. Tracking it per-entry
	 * is required for `extends` chains, where parent paths may reference
	 * directories outside the child's baseDir. */
	baseDir: string;
}

/**
 * A tsconfig and everything it extends, nearest first: the file itself, then
 * its `extends` entries from last to first, since a later entry wins in
 * TypeScript. Bare specifiers like `next/tsconfig.json` are not followed.
 * @param file - Absolute path of the tsconfig
 * @param visited - Files already read, which also stops cycles
 * @returns Each readable config with its path
 */
function tsconfigChain(file: string, visited: Set<string> = new Set()): { file: string; cfg: RawTsconfig }[] {
	if (visited.has(file)) return [];
	visited.add(file);
	const cfg = readTsconfig(file);
	if (!cfg) return [];
	const parents = [cfg.extends ?? []]
		.flat()
		.filter((entry) => entry.startsWith(".") || path.isAbsolute(entry))
		.reverse();
	return [
		{ file, cfg },
		...parents.flatMap((entry) => {
			const resolved = path.resolve(path.dirname(file), entry);
			return tsconfigChain(resolved.endsWith(".json") ? resolved : `${resolved}.json`, visited);
		}),
	];
}

/** Merge the `paths` of a tsconfig and its parents; the nearest definition
 * of a key wins. Each entry keeps the folder of the file that defined it, so
 * `../src/*` in a parent resolves from the parent. */
function pathsOf(file: string): Map<string, ResolvedPath[]> {
	const merged = new Map<string, ResolvedPath[]>();
	for (const node of tsconfigChain(file)) {
		const baseDir = path.resolve(path.dirname(node.file), node.cfg.compilerOptions?.baseUrl ?? ".");
		for (const [key, targets] of Object.entries(node.cfg.compilerOptions?.paths ?? {})) {
			if (!merged.has(key)) merged.set(key, targets.map((target) => ({ target, baseDir })));
		}
	}
	return merged;
}

/** The project's `paths`. A new Vite app has none in tsconfig.json, only in
 * the files it references. */
function projectPaths(cwd: string): Map<string, ResolvedPath[]> {
	const root = path.join(cwd, "tsconfig.json");
	const own = pathsOf(root);
	if (own.size > 0) return own;
	for (const { path: reference } of readTsconfig(root)?.references ?? []) {
		if (!reference) continue;
		const target = path.resolve(cwd, reference);
		const found = pathsOf(target.endsWith(".json") ? target : path.join(target, "tsconfig.json"));
		if (found.size > 0) return found;
	}
	return own;
}

/** Detect the implicit `src/` layout used by `pnpm create next-app --src-dir`
 * and Vite's default React template. Cheap fs check. */
export function detectSrcLayout(cwd: string): boolean {
	return (
		fs.existsSync(path.join(cwd, "src", "app")) ||
		fs.existsSync(path.join(cwd, "src", "components")) ||
		fs.existsSync(path.join(cwd, "src", "pages"))
	);
}

/**
 * Resolve a `hex.config.json` alias to an absolute filesystem path.
 *
 * The result can be outside `cwd` when that is where the alias points, for
 * example to another package of a monorepo. Callers that write must check.
 *
 * @param cwd - Project root.
 * @param alias - Raw alias string from `hex.config.json#aliases.*`
 *                (e.g. `"@/components"`, `"~/components"`, `"src/components"`).
 * @returns Absolute path the alias resolves to on disk.
 */
export function resolveAlias(cwd: string, alias: string): string {
	if (alias.startsWith("/")) return alias;
	if (alias.startsWith(".")) return path.resolve(cwd, alias);

	const cacheKey = `${cwd}::${alias}`;
	const cached = aliasRootCache.get(cacheKey);
	if (cached) return cached;

	const resolved = resolveThroughPaths(cwd, alias) ?? resolveWithoutPaths(cwd, alias);
	aliasRootCache.set(cacheKey, resolved);
	return resolved;
}

/** Resolve an alias with the longest `<prefix>/*` key that matches it.
 *
 * tsconfig allows multi-target paths like `"@/*": ["./src/*", "./*"]` —
 * prefer the first target under cwd that exists, skipping cwd itself, which
 * is almost always a catch-all listed last. If nothing exists yet, take the
 * first target inside the project, and one outside only as the last resort. */
function resolveThroughPaths(cwd: string, alias: string): string | null {
	const paths = projectPaths(cwd);
	const key = [...paths.keys()]
		.filter((k) => k.length > 2 && k.endsWith("/*") && `${alias}/`.startsWith(k.slice(0, -1)))
		.sort((a, b) => b.length - a.length)[0];
	if (key === undefined) return null;

	const roots = (paths.get(key) ?? []).map(({ target, baseDir }) => path.resolve(baseDir, target.replace(/\*$/, "")));
	const inside = roots.filter((root) => root === cwd || root.startsWith(cwd + path.sep));
	const root = inside.find((dir) => dir !== cwd && fs.existsSync(dir)) ?? inside[0] ?? roots[0];
	return root === undefined ? null : path.join(root, alias.slice(key.length - 1));
}

/** What an alias means when tsconfig doesn't say: `@/` is `src/` or the
 * project root, and anything else is a plain path. */
function resolveWithoutPaths(cwd: string, alias: string): string {
	if (!alias.startsWith("@/")) return path.resolve(cwd, alias);
	return path.resolve(cwd, detectSrcLayout(cwd) ? "src" : "", alias.slice(2));
}

/** Test-only: clear the per-process caches. Tests that simulate multiple
 * fixtures need this because the same `cwd` (a tmpdir) gets stamped with
 * different layouts across cases. */
export function _resetAliasCacheForTests(): void {
	tsconfigCache.clear();
	aliasRootCache.clear();
}
