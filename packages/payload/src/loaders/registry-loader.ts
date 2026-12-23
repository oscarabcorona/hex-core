import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { internalDepToSlug, resolveInternalDepForPlatform, SLUG_REGEX } from "@hex-core/registry";

export { internalDepToSlug, resolveInternalDepForPlatform, SLUG_REGEX };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Build the ordered list of registry-directory candidates for a given install
 * shape. Exported so tests can lock down the priority — the bundled-tarball
 * path must always win over monorepo-dev or cwd-mirror fallbacks. This must
 * stay in lockstep with @hex-core/cli's `buildRegistryCandidates`; a test in
 * each package enforces it.
 *
 * @param here - The directory containing the calling module.
 * @param cwd - The consumer's working directory.
 */
export function buildRegistryCandidates(here: string, cwd: string): string[] {
	return [
		// Bundled inside the published @hex-core/payload tarball: tsdown outputs
		// dist/index.js and the prebuild step copies registry/ into the package
		// root, so the bundled path is `dist/../registry`. Node-resolution
		// anchors `import.meta.url` at the consumer's installed
		// `node_modules/@hex-core/payload/dist/index.js`, so this is what every
		// downstream consumer (MCP server, Studio, CLI scripts) hits first.
		path.resolve(here, "../registry"),
		// Defensive: bundled output in a nested subdir scenario.
		path.resolve(here, "../../registry"),
		// Monorepo dev (tsx): packages/payload/src/loaders → ../../../../registry
		path.resolve(here, "../../../../registry"),
		// Defensive: tsx run from a different src subdir.
		path.resolve(here, "../../../registry"),
		// Last-resort: consumer-mirrored registry/ next to their cwd.
		path.resolve(cwd, "registry"),
	];
}

/**
 * Return the first candidate that exists on disk. Pure — exposed for tests.
 */
export function firstExistingPath(candidates: string[]): string | null {
	for (const candidate of candidates) {
		if (fs.existsSync(candidate)) return candidate;
	}
	return null;
}

/**
 * Locate the registry directory by searching known candidate paths.
 * @returns The absolute path to the registry directory
 * @throws {Error} If no candidate directory exists
 */
function findRegistryDir(): string {
	const candidates = buildRegistryCandidates(__dirname, process.cwd());
	const found = firstExistingPath(candidates);
	if (found) return found;
	throw new Error(`Could not find registry directory. Searched: ${candidates.join(", ")}`);
}

let cachedRegistryDir: string | null = null;
/**
 * Get the cached registry directory path, resolving it on first call.
 * Shared by registry-loader and recipe-loader so both stay in sync.
 * @returns The absolute path to the registry directory
 */
export function getRegistryDir(): string {
	if (!cachedRegistryDir) {
		cachedRegistryDir = findRegistryDir();
	}
	return cachedRegistryDir;
}

export interface RegistryIndex {
	name: string;
	version: string;
	description: string;
	homepage: string;
	items: Array<{
		name: string;
		displayName: string;
		description: string;
		category: string;
		subcategory?: string;
		/**
		 * Render target. Omitted from the emitted JSON for web items (the
		 * default), present as `"native"` for `@hex-core/native` items and
		 * `"html"` for HTML + Tailwind items — so read it as
		 * `item.platform ?? "web"`.
		 */
		platform?: "web" | "native" | "html";
		tags: string[];
		internalDeps: string[];
		tokenBudget?: number;
	}>;
}

export interface RegistryItem {
	name: string;
	displayName: string;
	description: string;
	category: string;
	subcategory?: string;
	version: string;
	framework: string;
	/** Render target; absent means `"web"`. See `RegistryIndex.items[].platform`. */
	platform?: "web" | "native" | "html";
	props: unknown[];
	variants: unknown[];
	slots: unknown[];
	files: Array<{ path: string; content: string; type: string }>;
	/**
	 * Mirrors `dependencySchema` in `@hex-core/registry`. `heavyPeer` is
	 * declared here (not just `npm`/`internal`/`peer`) because 18 items ship
	 * it and consumers must not need an `as` cast to read it.
	 */
	dependencies: {
		npm?: string[];
		internal?: string[];
		peer?: string[];
		heavyPeer?: Array<{ name: string; version: string; bundleKbGzip?: number; reason?: string }>;
	};
	tokensUsed: string[];
	cssVariables?: Record<string, { light: string; dark: string }>;
	examples: Array<{ title: string; description: string; code: string; composition?: string[] }>;
	ai: Record<string, unknown>;
	tags: string[];
}

/**
 * Load and parse the registry index from disk.
 * @returns The parsed registry index containing all component summaries
 */
export function loadRegistry(): RegistryIndex {
	const dir = getRegistryDir();
	const indexPath = path.join(dir, "registry.json");
	const content = fs.readFileSync(indexPath, "utf-8");
	return JSON.parse(content);
}

// Module-level cache for registry items so MCP tools that fan out across
// the catalog (search_compositions, verify_checklist, emit_app_context)
// don't re-read + re-parse the same JSON files on every call. Cache is
// keyed by item name; entries are immutable from the consumer's POV
// (registry tarball is bundled at publish time).
//
// SIZE: 213 entries, ~3.5 MB, for a process that touches the whole catalog.
// The previous note said "~47 entries (~1MB total) — bounded", which was true
// at 0.4.0 and quietly stopped being true; it is recorded here because a
// caller reading the old number would have concluded that fanning out across
// every item was cheap. It is bounded, but by the catalog size, which grows.
const registryItemCache = new Map<string, RegistryItem>();

/**
 * Load a single registry item by name. Memoized after first read — the
 * registry directory is bundled into the published tarball and doesn't
 * change at runtime, so the cache never needs invalidation in normal
 * MCP operation.
 * @param name - The component name (must match `SLUG_REGEX`)
 * @returns The parsed registry item, or null if the name is invalid or not found
 */
export function loadRegistryItem(name: string): RegistryItem | null {
	if (!SLUG_REGEX.test(name)) return null;

	const cached = registryItemCache.get(name);
	if (cached) return cached;

	const dir = getRegistryDir();
	const itemPath = path.join(dir, "items", `${name}.json`);
	if (!fs.existsSync(itemPath)) return null;

	const content = fs.readFileSync(itemPath, "utf-8");
	const parsed = JSON.parse(content) as RegistryItem;
	registryItemCache.set(name, parsed);
	return parsed;
}

