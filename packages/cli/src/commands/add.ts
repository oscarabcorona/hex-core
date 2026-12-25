import * as fs from "node:fs";
import * as path from "node:path";
import { parseMap, type RegistryItem } from "@hex-core/payload";
import { resolveInternalDepForPlatform, SLUG_REGEX, toPlatformSlug } from "@hex-core/registry";
import pc from "picocolors";
import { z } from "zod";
import {
	formatManualInstallCommand,
	promptHeavyPeers,
	type PendingHeavyPeer,
} from "../lib/heavy-peer-prompt.js";
import type { PlatformKind } from "../lib/detect-framework.js";
import { detectTailwind, type TailwindVersion } from "../lib/detect-tailwind.js";
import { detectPackageManager, findOutOfRangeDeps, installCommand } from "../lib/package-manager.js";
import { printSkillsHint } from "../lib/post-install.js";
import { resolvePlatform, resolveSlugForPlatform } from "../lib/resolve-platform.js";
import { requireAliases } from "../lib/hex-config.js";
import { resolveAlias } from "../lib/resolve-alias.js";
import { type AliasConfig, DEFAULT_ALIASES, renderRegistrySource } from "../lib/rewrite-imports.js";
import { findRegistryDir } from "../lib/registry-dir.js";
import { runInstall } from "../lib/run-install.js";
import { withSpinner } from "../lib/spinner.js";

/**
 * Layout primitives covered by `hex add --pack layout` and used by the post-install nudge to detect whether the consumer has at least one composition primitive installed. Strict subset of the `app-shell` recipe (`packages/registry/src/recipes/app-shell.recipe.ts`) — six primitives most projects need, while the recipe is the wider 12-primitive blueprint. Kept inline (not a registry field) so the CLI can decide its UX surface independently of any one schema.
 */
const LAYOUT_PACK = ["container", "stack", "cluster", "grid", "spacer", "empty"] as const;

/**
 * The `components/ui/*` path a registry item writes, rooted at the project.
 *
 * Read from the item, never composed from its slug: the two diverge on
 * native, where `native-text` installs `components/ui/text.tsx`.
 * @param ctx - Shared add context, for the registry dir and alias resolution
 * @param slug - A registry item name
 * @returns The cwd-relative path, or null when the item has no component file
 */
function mainComponentPathFor(ctx: Context, slug: string): string | null {
	const item = readItem(path.join(ctx.registryDir, "items"), slug) as
		| { files?: { path: string }[] }
		| null;
	const file = item?.files?.find((f) => f.path.startsWith("components/ui/") || f.path.startsWith("components/hex/"));
	if (!file) return null;
	return path.relative(ctx.cwd, resolveWritePath(ctx.cwd, ctx.aliases, file.path));
}

/**
 * Slugs already on disk under the consumer's `components/ui/` alias (or
 * `components/hex/` in an HTML project).
 * Pure read — used by both the related-primitives nudge and the
 * layout-pack nudge to filter out things the user already has.
 * @param ctx - Shared add context with resolved aliases.
 * @returns The set of slugs the consumer has installed locally.
 */
function listInstalledSlugs(ctx: Context): Set<string> {
	const dir = resolveAlias(ctx.cwd, ctx.aliases.components);
	const ui = path.join(dir, ctx.platform === "html" ? "hex" : "ui");
	if (!fs.existsSync(ui)) return new Set();
	const out = new Set<string>();
	for (const entry of fs.readdirSync(ui)) {
		const match = (ctx.platform === "html" ? /^([a-z][a-z0-9-]*)\.html$/ : /^([a-z][a-z0-9-]*)\.tsx?$/).exec(entry);
		const slug = match?.[1];
		if (slug) out.add(slug);
	}
	return out;
}

/**
 * Print the "Related primitives you might want next" line, aggregating
 * the `ai.relatedComponents` from every slug installed in this run.
 * Filters out things already on disk + the freshly-installed slugs.
 * Capped at 8 suggestions, alphabetized, single line for copy-paste.
 *
 * Closes the AI-onboarding gap where `hex add card` never nudged the
 * agent toward separator / button / container / stack.
 */
/**
 * Read a registry item, memoized for the life of the process.
 *
 * `hex add` reaches the same item JSON from up to three places — the install
 * walk, the related-primitives hint, and the `--from` manifest check — and
 * each did its own `readFileSync` + `JSON.parse`. It does NOT go through
 * `loadCatalog`, whose cache covers `hex map` and `hex poc`, so that fix left
 * this path untouched. Items average ~17 KB and a dependency closure is
 * commonly 10–25 slugs.
 *
 * Returns null for a missing or malformed item; callers already treat both as
 * "not found", and a negative result is cached too so a miss costs one probe.
 *
 * Typed as `RegistryItem` without re-validating, matching what payload's own
 * `loadRegistryItem` does: the registry ships inside the published tarball, so
 * its shape is a build-time guarantee rather than untrusted input. This is a
 * narrowing of what was here before — the previous `JSON.parse` handed back
 * `any`, so every field read downstream was unchecked.
 * @param itemsDir - Absolute path to the registry's `items/` directory
 * @param slug - Component slug
 * @returns The parsed item, or null when absent or unparseable
 */
const itemReadCache = new Map<string, RegistryItem | null>();
function readItem(itemsDir: string, slug: string): RegistryItem | null {
	const key = path.join(itemsDir, `${slug}.json`);
	const hit = itemReadCache.get(key);
	if (hit !== undefined) return hit;

	if (!fs.existsSync(key)) {
		itemReadCache.set(key, null);
		return null;
	}
	try {
		const parsed = JSON.parse(fs.readFileSync(key, "utf-8")) as RegistryItem;
		itemReadCache.set(key, parsed);
		return parsed;
	} catch {
		itemReadCache.set(key, null);
		return null;
	}
}

/**
 * Find which files of an item belong to its dependencies. An item carries
 * copies of the components it imports, so `date-picker` also ships
 * `popover.tsx`, which is the user's own file once they edit it.
 * @param itemsDir - Absolute path to the registry's `items/` directory
 * @param item - The item to inspect
 * @param owners - Owner slug by file path, filled in by the walk
 * @param seen - Slugs already walked
 * @returns The slug of the owning dependency, by file path
 */
function dependencyFileOwners(
	itemsDir: string,
	item: RegistryItem,
	owners = new Map<string, string>(),
	seen = new Set<string>([item.name]),
): Map<string, string> {
	for (const dep of item.dependencies.internal ?? []) {
		const slug = resolveInternalDepForPlatform(
			dep,
			item.platform ?? "web",
			(name) => readItem(itemsDir, name) !== null,
		);
		const depItem = slug && !seen.has(slug) ? readItem(itemsDir, slug) : null;
		if (!slug || !depItem) continue;
		seen.add(slug);
		// Deepest first: button.tsx belongs to `button`, not to an item between them.
		dependencyFileOwners(itemsDir, depItem, owners, seen);
		for (const file of depItem.files) {
			if (file.path.startsWith("components/ui/") && !owners.has(file.path)) owners.set(file.path, slug);
		}
	}
	return owners;
}

/** How each platform is named in the CLI's messages. */
const PLATFORM_LABEL: Readonly<Record<PlatformKind, string>> = {
	web: "web (React)",
	native: "React Native",
	html: "HTML",
};

/**
 * Tell the user how to load the behavior scripts an HTML item installed.
 * Markup is pasted by hand, so nothing else would reference them.
 * @param scripts - Cwd-relative paths of the installed `.js` files
 * @param dryRun - Whether nothing was actually written
 */
function printHtmlScriptHint(scripts: readonly string[], dryRun: boolean): void {
	console.log(`\n${dryRun ? "Would print next steps:" : "Next steps:"}`);
	console.log("  Copy the markup you want from the .html files, then load each script once per page:");
	for (const script of scripts) {
		console.log(`  <script type="module" src="/${script.split(path.sep).join("/")}"></script>`);
	}
}

function printRelatedPrimitivesHint(ctx: Context, runSlugs: Iterable<string>): void {
	const registryDir = ctx.registryDir;
	const itemsDir = path.join(registryDir, "items");
	const suggestions = new Set<string>();
	const runSet = new Set(runSlugs);
	for (const slug of runSet) {
		// A missing or malformed item is skipped, not fatal — this is the
		// post-install hint path and must never crash a successful add.
		const raw = readItem(itemsDir, slug) as { ai?: { relatedComponents?: unknown } } | null;
		if (!raw) continue;
		const related = raw.ai?.relatedComponents;
		if (!Array.isArray(related)) continue;
		for (const candidate of related) {
			if (typeof candidate !== "string" || candidate.length === 0) continue;
			// Validate the candidate is a real registry slug. A schema typo
			// would otherwise reach the user as `hex add stacks` and error
			// on the very next command they run.
			const item = readItem(itemsDir, candidate) as { platform?: string } | null;
			if (!item) continue;
			// And a real slug *for this project*. A web item's related list is
			// full of web slugs, so a refused `hex add data-table` in an Expo
			// app was following its own error with "try `hex add pagination`",
			// which is refused for exactly the same reason.
			if ((item.platform ?? "web") !== ctx.platform) continue;
			suggestions.add(candidate);
		}
	}
	const onDisk = listInstalledSlugs(ctx);
	for (const slug of runSet) suggestions.delete(slug);
	// Native items ship unprefixed (`text.tsx`), so the on-disk slug is
	// `text` while the registry name is `native-text`. Deleting only the bare
	// slug left the component the user had just installed sitting in its own
	// "you might want next" list.
	for (const slug of onDisk) {
		suggestions.delete(slug);
		suggestions.delete(toPlatformSlug(slug, ctx.platform));
	}
	if (suggestions.size === 0) return;
	const ordered = [...suggestions].sort();
	const capped = ordered.slice(0, 8);
	const overflow = ordered.length - capped.length;
	console.log(`\nRelated primitives you might want next:`);
	console.log(`  hex add ${capped.join(" ")}${overflow > 0 ? ` (+${overflow} more)` : ""}`);
}

/**
 * Print the layout-pack nudge when the user installed several interactive
 * primitives without any layout primitives on hand. The "without layout"
 * test counts both this-run slugs AND what's already on disk — once the
 * project has stack/grid/container, the nudge stays quiet forever.
 */
function printLayoutPackNudge(ctx: Context, runSlugs: Iterable<string>): void {
	// The layout pack is web-only — a React Native app composes with `View`
	// and gap classes, and an HTML page with plain flex and grid classes.
	if (ctx.platform !== "web") return;
	const runSet = new Set(runSlugs);
	const onDisk = listInstalledSlugs(ctx);
	const haveLayout = LAYOUT_PACK.some((slug) => runSet.has(slug) || onDisk.has(slug));
	if (haveLayout) return;
	// Only nudge when the user added a meaningful interactive batch.
	// Pulling lib/utils or a single primitive shouldn't trip it.
	if (runSet.size < 3) return;
	console.log(`\nYou added ${runSet.size} primitives but no layout primitives.`);
	console.log(`Most apps compose them together — try:`);
	console.log(`  hex add --pack layout`);
}

/**
 * Expand the `--pack layout` shortcut into the canonical layout-primitive
 * slug list. Exported for the CLI entry point so `program.command("add")`
 * can splice the names into argv before the normal queue walker runs.
 *
 * @returns The list of layout-primitive slugs.
 */
export function layoutPack(): readonly string[] {
	return LAYOUT_PACK;
}

export interface AddOptions {
	yes: boolean;
	overwrite: boolean;
	/** When true (default), also install internal component dependencies recursively. */
	deps: boolean;
	/** When true (default), also auto-install npm peer deps via the consumer's package manager. */
	install: boolean;
	/** When true, plan but do not write files or run installs. Prints what would happen. */
	dryRun?: boolean;
	/** Optional path to a `hex.components.json`-style manifest. If set, the manifest's `components` array seeds the queue. */
	from?: string;
	/**
	 * Force a render target instead of asking the project. Without it the
	 * platform comes from `hex.config.json`, then from framework detection.
	 */
	platform?: PlatformKind;
}

const ManifestSchema = z
	.object({
		$schema: z.string().optional(),
		components: z.array(z.string().regex(SLUG_REGEX, "invalid component slug")).min(1),
	})
	.strict();

interface Context {
	registryDir: string;
	cwd: string;
	options: AddOptions;
	/** Items the user named. Only their component files obey `--overwrite`. */
	named: ReadonlySet<string>;
	aliases: AliasConfig;
	/** Tailwind version of the project, which decides a few class names. */
	tailwind: TailwindVersion;
	/** Slugs already processed in this invocation — prevents duplicate writes and infinite loops on future cyclic data. */
	visited: Set<string>;
	/** Aggregate npm peer deps collected across every item the queue installs. Deduped + auto-installed once at the end. */
	pendingNpmDeps: Set<string>;
	/** Post-install reminder strings (e.g. "mount <Toaster /> in layout"). Deduped + printed once at the end. */
	postInstallHints: Set<string>;
	/** Heavy peer deps (xterm, mermaid, etc.) keyed by package name. `requiredBy` accumulates the slugs that asked for each. */
	pendingHeavyPeers: Map<string, PendingHeavyPeer>;
	/** Shared lib files that `--overwrite` left alone, for one note at the end. */
	keptLibFiles: Set<string>;
	/** Files that would be written (in dry-run) or were written. Cwd-relative for stable display. */
	plannedWrites: string[];
	/** Cwd-relative paths of the behavior scripts HTML items installed, for the script-tag hint. */
	htmlScripts: string[];
	/** Render target for this run; items of the other platform are refused. */
	platform: PlatformKind;
	/** True once an item was refused because a file would land outside the project. */
	escaped: boolean;
}

/**
 * Translate a registry-item file path (e.g. `"components/ui/button.tsx"` or
 * `"lib/utils.ts"`) into the absolute write path the consumer's project
 * actually expects, honoring `hex.config.json#aliases` and `tsconfig.json`.
 *
 * The registry stores paths with a fixed prefix convention: every component
 * file starts with `components/`, every shared util with `lib/`. We strip
 * that prefix and prepend the resolved alias root, so a Next.js `--src-dir`
 * project gets `<cwd>/src/components/ui/button.tsx` instead of the raw
 * `<cwd>/components/ui/button.tsx`.
 */
export function resolveWritePath(cwd: string, aliases: AliasConfig, filePath: string): string {
	const normalized = filePath.replace(/\\/g, "/");
	if (normalized.startsWith("components/")) {
		const rest = normalized.slice("components/".length);
		return path.join(resolveAlias(cwd, aliases.components), rest);
	}
	if (normalized.startsWith("lib/")) {
		const rest = normalized.slice("lib/".length);
		return path.join(resolveAlias(cwd, aliases.lib), rest);
	}
	return path.resolve(cwd, normalized);
}

/** Cwd-relative version for log lines — keeps output portable across machines. */
function displayPath(cwd: string, abs: string): string {
	const rel = path.relative(cwd, abs);
	return rel === "" ? "." : rel;
}

/**
 * Per-component post-install reminders. Some items can't fully wire themselves
 * into a host app from `add` alone — sonner needs a `<Toaster />` mounted in
 * the root layout, for example. These hints get aggregated across the queue
 * and printed once at the end so the user can't miss the step.
 *
 * Promote to a registry-schema field once a third item needs one — three
 * lines of inline data is cheaper than a schema migration today.
 */
const POST_INSTALL_HINTS: Record<string, string> = {
	sonner: [
		"Mount <Toaster /> once in your root layout (e.g. app/layout.tsx) so toast() calls render somewhere:",
		"",
		"  import { Toaster } from \"@/components/ui/sonner\";",
		"",
		"  export default function RootLayout({ children }) {",
		"    return (",
		"      <html><body>",
		"        {children}",
		"        <Toaster />",
		"      </body></html>",
		"    );",
		"  }",
	].join("\n"),
};

/**
 * Warn about packages the project already has at a version the new component
 * doesn't support. They are not changed: other code may depend on them.
 * @param cwd - Project root
 * @param specs - The npm specs the installed items declare
 */
function printOutOfRangeDeps(cwd: string, specs: string[]): void {
	const outOfRange = findOutOfRangeDeps(cwd, specs);
	if (outOfRange.length === 0) return;
	const manager = detectPackageManager(cwd);
	console.log(`\n${pc.yellow("Warning:")} your project has a version these components don't support:`);
	for (const dep of outOfRange) {
		console.log(`  ${dep.name}: you have ${dep.installed}, needed ${dep.required}`);
	}
	const command = installCommand(
		manager,
		outOfRange.map((dep) => `${dep.name}@${dep.required}`),
	);
	console.log(`  It was left as it is. To change it: ${command}`);
}

/**
 * A shared lib file is an idempotent utility that every component pulls in
 * (lib/utils.ts, lib/color.ts). On a re-`add`, we silently skip these
 * instead of nagging the user about `--overwrite` — they almost never want
 * to clobber a customized lib/utils.ts just to install another component.
 */
function isSharedLibFile(file: { path: string; type?: string }): boolean {
	if (file.type === "registry:lib") return true;
	const normalized = file.path.replace(/\\/g, "/");
	return normalized.startsWith("lib/") || normalized.startsWith("./lib/");
}

/**
 * Copy a single registry item's files into the project. Writes are path-safe
 * (no escape from cwd) and skip existing files. `--overwrite` replaces the
 * component files of items the user named, never shared lib files or
 * dependencies, which may hold the user's own edits. Returns
 * the slugs of internal component deps the item imports — the caller uses
 * this to walk the dependency graph.
 * @param name - Component slug to install
 * @param ctx - Shared registry/cwd/options/visited context
 * @returns Array of internal-dep slugs this item pulled in, or null on failure
 */
function installOne(name: string, ctx: Context): string[] | null {
	if (!SLUG_REGEX.test(name)) {
		console.error(`Invalid component name: "${name}"`);
		return null;
	}
	if (ctx.visited.has(name)) return [];
	ctx.visited.add(name);

	const item = readItem(path.join(ctx.registryDir, "items"), name);
	if (!item) {
		console.error(`Component "${name}" not found.`);
		return null;
	}

	// Refuse to write a component built for the other renderer. Without this,
	// asking a React Native project for a component with no native port
	// installs the React DOM one — it copies cleanly, then fails at runtime
	// with an error pointing at the component rather than at this decision.
	const itemPlatform = item.platform ?? "web";
	if (itemPlatform !== ctx.platform) {
		console.error(
			`Component "${name}" is a ${PLATFORM_LABEL[itemPlatform]} component; this project is ${PLATFORM_LABEL[ctx.platform]}.`,
		);
		console.error(
			ctx.platform === "web"
				? `  Pass --platform ${itemPlatform} if this really is a ${PLATFORM_LABEL[itemPlatform]} project.`
				: `  No ${PLATFORM_LABEL[ctx.platform]} version exists yet. Run \`hex list --platform ${ctx.platform}\` to see what does.`,
		);
		return null;
	}

	console.log(`\nAdding ${pc.bold(item.displayName)}...`);

	const cwdPrefix = ctx.cwd.endsWith(path.sep) ? ctx.cwd : ctx.cwd + path.sep;
	const targets = item.files.map((file) => ({ file, targetPath: resolveWritePath(ctx.cwd, ctx.aliases, file.path) }));
	// Path-traversal guard: every target must live strictly under cwd. A bare
	// `startsWith(ctx.cwd)` would accept "/Users/project-evil/x" as if it lived
	// under "/Users/project", so the prefix ends in the separator. One file
	// outside fails the whole item, since half of it wouldn't work.
	const outside = targets.filter(({ targetPath }) => targetPath !== ctx.cwd && !targetPath.startsWith(cwdPrefix));
	if (outside.length > 0) {
		for (const { file, targetPath } of outside) {
			console.error(`  Skip: ${file.path} (path escapes project directory: ${targetPath})`);
		}
		if (!ctx.escaped) {
			console.error("  Your aliases point outside this project. Run the command in the package that owns that folder.");
		}
		ctx.escaped = true;
		return null;
	}

	const itemsDir = path.join(ctx.registryDir, "items");
	const owners = dependencyFileOwners(itemsDir, item);
	for (const { file, targetPath } of targets) {
		// Some items ship a component without declaring it, so the item that is
		// named after the file comes first.
		const namesake = toPlatformSlug(path.posix.parse(file.path).name, itemPlatform);
		const isMainFile = readItem(itemsDir, namesake)?.files[0]?.path === file.path;
		const owner = isMainFile ? namesake : (owners.get(file.path) ?? name);
		const overwrite = ctx.options.overwrite && ctx.named.has(owner) && !isSharedLibFile(file);
		const skipHint =
			ctx.options.overwrite && !ctx.named.has(owner)
				? `kept, add ${owner} by name to overwrite it`
				: "already exists, use --overwrite";
		const targetDir = path.dirname(targetPath);
		const display = displayPath(ctx.cwd, targetPath);
		// Another item of this run already brought the same file.
		if (ctx.plannedWrites.includes(display)) continue;

		// Registry items ship with monorepo-source-style imports
		// (e.g. `../command/command.js`). Rewrite to the consumer's alias
		// paths and drop `.js` suffixes before writing to disk.
		// HTML items are copied as they are: their scripts import nothing.
		const rewritten =
			itemPlatform !== "html" &&
			(file.type === "registry:component" || file.type === "registry:lib" || /\.(?:tsx?|jsx?)$/.test(file.path))
				? renderRegistrySource(file.content, ctx.aliases, ctx.tailwind)
				: file.content;

		if (ctx.options.dryRun) {
			// Dry-run still needs the existence check to decide whether to
			// announce a write or a skip. Disk state can change between this
			// check and any real future invocation, but that's outside dry-run's
			// contract — we're just reporting on intent.
			if (fs.existsSync(targetPath) && !overwrite) {
				if (isSharedLibFile(file)) {
					if (ctx.options.overwrite) ctx.keptLibFiles.add(display);
					continue;
				}
				console.log(`  ${pc.dim("Skip:")} ${display} ${pc.dim(`(${skipHint})`)}`);
				continue;
			}
			ctx.plannedWrites.push(display);
			console.log(`  ${pc.cyan("Would write:")} ${display}`);
			continue;
		}

		// Atomic write path: use the `wx` flag (exclusive create) when not
		// overwriting so the existence check and the write happen as a single
		// fs operation. Closes the TOCTOU race CodeQL flagged on the prior
		// existsSync-then-writeFileSync pattern.
		fs.mkdirSync(targetDir, { recursive: true });
		const writeFlag = overwrite ? "w" : "wx";
		try {
			fs.writeFileSync(targetPath, rewritten, { flag: writeFlag });
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === "EEXIST") {
				// Shared lib files (lib/utils.ts, lib/color.ts) are idempotent
				// utilities every component depends on. Once any component is
				// added, they're already on disk, and every subsequent `hex add`
				// would print a misleading "use --overwrite" line for them — but
				// users almost never want to clobber a customized lib/utils.ts
				// just to add another component. Silently no-op for these.
				// Component files keep the loud hint since "I want to refresh my
				// Button source" is the common case.
				if (isSharedLibFile(file)) {
					if (ctx.options.overwrite) ctx.keptLibFiles.add(display);
					continue;
				}
				console.log(`  ${pc.dim("Skip:")} ${display} ${pc.dim(`(${skipHint})`)}`);
				continue;
			}
			throw err;
		}
		ctx.plannedWrites.push(display);
		console.log(`  ${pc.green("Write:")} ${display}`);
	}
	if (itemPlatform === "html") {
		for (const file of item.files) {
			if (file.path.endsWith(".js")) ctx.htmlScripts.push(displayPath(ctx.cwd, resolveWritePath(ctx.cwd, ctx.aliases, file.path)));
		}
	}

	const deps = item.dependencies ?? {};
	// `deps.npm?.length > 0` was comparing `undefined > 0` for any item with no
	// npm deps. It happened to behave — that comparison is false — but it only
	// typechecked because `item` came back from an untyped `JSON.parse`.
	// Typing the read surfaced it.
	const npmDeps = deps.npm ?? [];
	if (npmDeps.length > 0) {
		console.log(`\n  Dependencies: ${npmDeps.join(", ")}`);
		for (const npm of npmDeps) ctx.pendingNpmDeps.add(npm);
	}

	if (Array.isArray(deps.heavyPeer) && deps.heavyPeer.length > 0) {
		for (const hp of deps.heavyPeer) {
			const existing = ctx.pendingHeavyPeers.get(hp.name);
			if (existing) {
				if (!existing.requiredBy.includes(name)) existing.requiredBy.push(name);
				// Two components requesting the same peer at different
				// version ranges — first-wins, but warn so the user knows
				// they may need to bump one component to align the range.
				if (existing.version !== hp.version) {
					console.warn(
						`  Warning: heavy peer ${hp.name} requested as both ` +
							`${existing.version} (by ${existing.requiredBy.filter((r) => r !== name).join(", ")}) ` +
							`and ${hp.version} (by ${name}). Using ${existing.version}.`,
					);
				}
			} else {
				ctx.pendingHeavyPeers.set(hp.name, {
					name: hp.name,
					version: hp.version,
					bundleKbGzip: hp.bundleKbGzip,
					reason: hp.reason,
					requiredBy: [name],
				});
			}
		}
	}

	const hint = POST_INSTALL_HINTS[name];
	if (hint) ctx.postInstallHints.add(hint);

	// Return every component slug this item depends on, regardless of whether
	// it's already on disk. The caller (queue loop) uses `visited` +
	// skip-if-exists to avoid redundant work; decoupling the dep list from disk
	// state means `--no-deps` warnings stay accurate across re-runs and also
	// matches what `verify_checklist` reports.
	const internalSlugs: string[] = [];
	for (const dep of (deps.internal ?? []) as string[]) {
		// Resolve against the DECLARING item's platform, not the project's.
		// Internal deps name a source path, which is identical inside a native
		// item and a web one, so the bare slug would point at the wrong
		// renderer's component.
		const depSlug = resolveInternalDepForPlatform(
			dep,
			itemPlatform,
			(name) => readItem(itemsDir, name) !== null,
		);
		if (!depSlug) {
			// A `lib/` ref names a shared module (`lib/utils`, and on native
			// `lib/text-context`), not a component slug. Those ship as
			// `type: "lib"` files alongside the item, so there is nothing to
			// resolve — exempt the whole prefix and keep the warning signal.
			// The same goes for `ai/types`, a shared module with no item.
			const shipped = item.files.some((file) => path.parse(file.path).name === path.basename(dep));
			// An item without files gets its code from a package, and a bare item
			// name is a note about a related item, not something to install.
			const known = item.files.length === 0 || readItem(itemsDir, dep) !== null;
			if (dep && !dep.startsWith("lib/") && !shipped && !known) {
				console.warn(
					`  Warning: ignoring unrecognized internal dep "${dep}" — expected "<folder>/<slug>/<slug>", such as "primitives/button/button".`,
				);
			}
			continue;
		}
		internalSlugs.push(depSlug);
	}

	return internalSlugs;
}

/**
 * Add one or more components from the registry into the current project.
 * By default, also installs internal component dependencies recursively —
 * e.g. `hex add combobox` pulls in `command` and `popover` too. Pass
 * `deps: false` to skip transitive install (the CLI surfaces this as the
 * `--no-deps` flag).
 * @param components - Array of component names to add
 * @param options - Configuration flags for the add operation
 * @param options.yes - Skip confirmation prompts
 * @param options.overwrite - Replace the files of the named components; dependencies and shared lib files are kept
 * @param options.deps - Install internal component dependencies recursively (default true)
 */
export async function addComponents(components: string[], options: AddOptions): Promise<void> {
	const registryDir = findRegistryDir();
	if (!registryDir) {
		console.error("Could not find registry.");
		process.exit(1);
	}

	const cwd = process.cwd();

	// Resolve initial queue: positional args XOR manifest. Mixing them is
	// almost always a mistake (the user typed both by accident), so error
	// rather than guess which the user actually meant.
	if (options.from && components.length > 0) {
		console.error("Pass either positional component names or --from <manifest>, not both.");
		process.exit(1);
	}
	const requested: string[] = options.from ? readManifest(cwd, options.from) : [...components];

	// A React Native project holds one platform, so `hex add button` there
	// means `native-button`. Internal deps are declared as *source paths*
	// (`primitives/text/text`), which resolve to the unprefixed slug, so the
	// same mapping has to run again on every transitive dep below.
	const aliases = requireAliases(cwd) ?? DEFAULT_ALIASES;
	const { platform, source, label } = resolvePlatform(cwd, options.platform);
	const itemsDir = path.join(registryDir, "items");
	const itemExists = (name: string): boolean => readItem(itemsDir, name) !== null;
	const queue: string[] = [];
	const rewrites: Array<{ from: string; to: string }> = [];
	for (const name of requested) {
		const resolved = resolveSlugForPlatform(name, platform, itemExists);
		queue.push(resolved.slug);
		if (resolved.rewritten) rewrites.push({ from: name, to: resolved.slug });
	}
	if (rewrites.length > 0) {
		const detail = source === "flag" ? `--platform ${platform}` : source === "config" ? "hex.config.json" : label;
		console.log(
			pc.dim(`${PLATFORM_LABEL[platform]} project (${detail}) — installing ${rewrites.map((r) => r.to).join(", ")}.`),
		);
	}

	// Snapshot of the direct asks for post-install nudges. Transitive deps
	// arrive via the queue walker and end up in `ctx.visited`, but the
	// "Related primitives" + layout-pack hints should reflect what the user
	// asked for (after platform resolution), not the dep graph.
	const directAsks = new Set(queue);

	const ctx: Context = {
		registryDir,
		cwd,
		options,
		named: directAsks,
		aliases,
		tailwind: detectTailwind(cwd).version,
		visited: new Set(),
		pendingNpmDeps: new Set(),
		postInstallHints: new Set(),
		pendingHeavyPeers: new Map(),
		keptLibFiles: new Set(),
		plannedWrites: [],
		htmlScripts: [],
		platform,
		escaped: false,
	};

	const pendingDeps: string[] = [];
	// Items the user asked for by name that could not be installed — unknown
	// slug, or built for the other renderer. Printing the reason and then
	// exiting 0 made `hex add a && hex add b` march straight past a refusal,
	// and any CI step wrapping the command saw a success.
	const failedAsks: string[] = [];

	while (queue.length > 0) {
		const name = queue.shift();
		if (!name) continue;

		const internalDeps = installOne(name, ctx);
		if (internalDeps === null) {
			if (directAsks.has(name)) failedAsks.push(name);
			continue;
		}

		if (options.deps) {
			// Transitive install: queue missing internal deps for the same pass.
			for (const dep of internalDeps) {
				if (!ctx.visited.has(dep)) queue.push(dep);
			}
		} else {
			pendingDeps.push(...internalDeps);
		}
	}

	if (ctx.keptLibFiles.size > 0) {
		console.log(pc.dim(`\nKept ${[...ctx.keptLibFiles].join(", ")}. To refresh one, delete it and run the command again.`));
	}

	if (!options.deps && pendingDeps.length > 0) {
		// Disk-aware filter at warning time: the user only wants to know about
		// deps that aren't already present in their project. installOne returned
		// the full registry list; now we narrow to actually-missing slugs.
		const missingOnDisk = Array.from(new Set(pendingDeps)).filter((slug) => {
			// The registry NAME is `native-text`; the file it writes is
			// `text.tsx`. Composing the path from the slug meant `hex add card`
			// warned that `native-text` was "not yet installed" on the very run
			// that wrote it — and would keep saying so forever.
			const relative = mainComponentPathFor(ctx, slug);
			if (!relative) return false;
			return !fs.existsSync(path.join(ctx.cwd, relative));
		});
		if (missingOnDisk.length > 0) {
			console.log(
				`\n  Warning: ${missingOnDisk.length} internal component(s) are not yet installed: ${missingOnDisk.join(", ")}`,
			);
			console.log(`  Install: hex add ${missingOnDisk.join(" ")}`);
			console.log(`  (or re-run without --no-deps to install them automatically)`);
		}
	}

	printOutOfRangeDeps(cwd, [
		...ctx.pendingNpmDeps,
		...Array.from(ctx.pendingHeavyPeers.values(), (peer) => `${peer.name}@${peer.version}`),
	]);

	if (ctx.pendingNpmDeps.size > 0) {
		const all = Array.from(ctx.pendingNpmDeps);
		if (options.dryRun) {
			console.log(`\n${pc.cyan("Would install:")} ${all.join(", ")}`);
		} else if (!options.install) {
			console.log(`\nSkipping auto-install (--no-install). Run yourself:`);
			console.log(`  ${installCommand(detectPackageManager(cwd), all)}`);
		} else {
			const result = await withSpinner(`Resolving ${all.length} peer dep${all.length === 1 ? "" : "s"}…`, () =>
				runInstall(all, { cwd }),
			);
			if (result.installed.length > 0 && result.exitCode !== 0) {
				console.log(`\nPeer-dep install via ${result.manager} exited with code ${result.exitCode}.`);
				console.log(`Run yourself: ${installCommand(result.manager, result.installed)}`);
				process.exitCode = 1;
			}
		}
	}

	if (ctx.pendingHeavyPeers.size > 0) {
		const peers = Array.from(ctx.pendingHeavyPeers.values());
		if (options.dryRun) {
			console.log(`\n${pc.cyan("Would prompt for heavy peers:")}`);
			for (const peer of peers) {
				console.log(`  → ${peer.name}@${peer.version}${peer.bundleKbGzip ? `  (~${peer.bundleKbGzip} KB gzip)` : ""}`);
			}
		} else if (!options.install) {
			const manager = detectPackageManager(cwd);
			console.log(`\nThe following heavy peer dependencies were skipped (--no-install):`);
			for (const peer of peers) {
				console.log(`  → ${peer.name}@${peer.version}${peer.bundleKbGzip ? `  (~${peer.bundleKbGzip} KB gzip)` : ""}`);
			}
			console.log(`\n  Run yourself: ${formatManualInstallCommand(manager, peers)}`);
		} else {
			const accepted = await promptHeavyPeers(peers, { assumeYes: options.yes });
			if (accepted) {
				const specs = peers.map((p) => `${p.name}@${p.version}`);
				const result = await withSpinner(
					`Installing ${specs.length} heavy peer${specs.length === 1 ? "" : "s"}…`,
					() => runInstall(specs, { cwd }),
				);
				if (result.installed.length > 0 && result.exitCode !== 0) {
					console.log(`\nHeavy-peer install via ${result.manager} exited with code ${result.exitCode}.`);
					console.log(`  Run yourself: ${formatManualInstallCommand(result.manager, peers)}`);
					process.exitCode = 1;
				}
			} else {
				const manager = detectPackageManager(cwd);
				console.log(`\nSkipped. Install when you're ready:`);
				console.log(`  ${formatManualInstallCommand(manager, peers)}`);
				console.log(`  (the component source was still copied — it just won't import successfully until the peer is installed)`);
			}
		}
	}

	if (ctx.htmlScripts.length > 0) printHtmlScriptHint(ctx.htmlScripts, options.dryRun === true);

	if (ctx.postInstallHints.size > 0) {
		const heading = options.dryRun ? `Would print next steps:` : `Next steps:`;
		console.log(`\n${heading}`);
		for (const hint of ctx.postInstallHints) {
			console.log(`\n${hint}`);
		}
	}

	// Surface the schema-declared related primitives + the layout-pack
	// nudge + the bundled-skill discovery tip. Quiet by default — each
	// helper only prints when its condition holds (related slugs not
	// already on disk; no layout primitives present; hex-core-* skills
	// installed under .claude/skills/).
	printRelatedPrimitivesHint(ctx, directAsks);
	printLayoutPackNudge(ctx, directAsks);
	printSkillsHint(cwd);

	if (options.dryRun) {
		console.log(`\n${pc.cyan(`Dry-run summary:`)} ${ctx.plannedWrites.length} file${ctx.plannedWrites.length === 1 ? "" : "s"} would be written, ${ctx.pendingNpmDeps.size} dep${ctx.pendingNpmDeps.size === 1 ? "" : "s"} would be installed.`);
		console.log(pc.dim(`(Re-run without --dry-run to apply.)`));
	}

	// Exit non-zero when something the user named could not be installed.
	// Deliberately last, so the hints above still print and the user sees
	// what to do next rather than a bare failure.
	if (failedAsks.length > 0 || ctx.escaped) {
		process.exit(1);
	}
}

/**
 * Read a `hex.components.json`-style manifest OR a `hex.map.json`
 * application map (as emitted by `hex map --out`), validate its shape,
 * and return the list of component slugs to enqueue. Resolved relative
 * to cwd.
 *
 * Manifest schema: `{ "components": ["button", "card", ...] }`. A map
 * file is recognized by its `screens` field and contributes its
 * `install.components` closure. Anything else (extra fields, mistyped
 * values) errors with a friendly message — both file formats are the
 * user's commit-tracked source of truth, so silent coercion would mask
 * bugs they need to see.
 */
function readManifest(cwd: string, manifestPath: string): string[] {
	const abs = path.isAbsolute(manifestPath) ? manifestPath : path.resolve(cwd, manifestPath);
	if (!fs.existsSync(abs)) {
		console.error(`Manifest not found: ${manifestPath}`);
		process.exit(1);
	}
	let raw: unknown;
	try {
		raw = JSON.parse(fs.readFileSync(abs, "utf-8"));
	} catch (err) {
		console.error(`Manifest ${manifestPath} is not valid JSON: ${(err as Error).message}`);
		process.exit(1);
	}
	if (typeof raw === "object" && raw !== null && "screens" in raw) {
		const map = parseMap(raw);
		if (!map.success) {
			console.error(`Map file ${manifestPath} is malformed: ${map.error}`);
			process.exit(1);
		}
		if (map.data.install.components.length === 0) {
			console.error(`Map file ${manifestPath} has an empty install list — nothing to add.`);
			process.exit(1);
		}
		// A hand-edited map can name a slug that passes the schema's slug
		// pattern but doesn't exist. Say so here rather than silently
		// installing a shorter list than the file asks for.
		const registryDir = findRegistryDir();
		if (registryDir) {
			const unknown = map.data.install.components.filter(
				(slug) => !fs.existsSync(path.join(registryDir, "items", `${slug}.json`)),
			);
			if (unknown.length > 0) {
				console.warn(
					`  Warning: ${manifestPath} names ${unknown.length} unknown component(s): ${unknown.join(", ")} — skipping them.`,
				);
			}
		}
		return map.data.install.components;
	}
	const result = ManifestSchema.safeParse(raw);
	if (!result.success) {
		console.error(`Manifest ${manifestPath} is malformed:`);
		for (const issue of result.error.issues) {
			console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
		}
		process.exit(1);
	}
	return result.data.components;
}
