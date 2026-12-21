import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
// The ENCODING IS NAMED, not defaulted. `gpt-tokenizer`'s bare entry point
// re-exports whichever encoding is current for the newest OpenAI model, so it
// silently became o200k_base in 3.x. That made the budgets baked in here
// disagree with `scripts/audit-tokens.ts` and with the ceilings pinned in
// `packages/mcp-server/src/contract.test.ts` (which always named cl100k_base),
// while every comment claimed the three agreed. Naming it is what makes the
// claim survive the next major.
import { encode } from "gpt-tokenizer/encoding/cl100k_base";
import { defaultTheme } from "@hex-core/tokens";
import {
	componentSchemaDefinition,
	internalDepToSlug,
	recipeSchemaDefinition,
	isNativeSlug,
	toNativeSlug,
	type ComponentSchemaDefinition,
	type Platform,
	type RecipeChecklistItem,
} from "@hex-core/registry";
import { collectNpmImports, packageName, runtimeImports } from "./lib/npm-imports.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const COMPONENTS_SRC = path.join(ROOT, "packages/components/src");
const NATIVE_SRC = path.join(ROOT, "packages/native/src");
const REGISTRY_OUT = path.join(ROOT, "registry");
const ITEMS_OUT = path.join(REGISTRY_OUT, "items");
const RECIPES_SRC = path.join(ROOT, "packages/registry/src/recipes");
const RECIPES_OUT = path.join(REGISTRY_OUT, "recipes");

// Ensure output dirs exist
fs.mkdirSync(ITEMS_OUT, { recursive: true });
fs.mkdirSync(RECIPES_OUT, { recursive: true });

interface SchemaFile {
	category: string;
	/**
	 * The directory name — the unprefixed slug. This is also the file name
	 * the item ships as (`components/ui/<name>.tsx`), for web and native
	 * alike: a native project has no web `button.tsx` to collide with, and
	 * `rewriteRegistryImports` resolves `../button/button.js` to
	 * `@/components/ui/button` either way. Only the registry item's `name`
	 * carries the `native-` prefix.
	 */
	name: string;
	platform: Platform;
	schemaPath: string;
	/** `null` for schema-only roots whose runtime ships from a sibling npm package. */
	componentPath: string | null;
	/** Shared `lib/*.ts` files every item from this root bundles. */
	libFiles: RegistryFile[];
}

/**
 * A package whose `src/<category>/<slug>/` folders each hold a
 * `<slug>.schema.ts` and a `<slug>.tsx` the registry copies into consumers.
 */
interface SourceRoot {
	src: string;
	platform: Platform;
	/** Filesystem directory → category key. */
	categories: Record<string, string>;
}

/**
 * Filesystem-directory → category-key map for the components package
 * (each entry is a per-component subdirectory containing `<name>.schema.ts`
 * and `<name>.tsx`). Explicit so future additions (`hooks`, `libs`,
 * `themes`) don't get silently mangled by a `replace(/s$/)` heuristic.
 */
const CATEGORY_DIR_TO_KEY = {
	primitives: "primitive",
	components: "component",
	blocks: "block",
	ai: "ai",
	artifacts: "artifact",
} as const;

/**
 * The native package ships primitives, components and AI Kit ports. Blocks
 * and artifacts stay web-only: the former compose page sections around DOM
 * layout, the latter drive canvas and terminal APIs.
 */
const NATIVE_CATEGORY_DIR_TO_KEY = {
	primitives: "primitive",
	components: "component",
	ai: "ai",
} as const;

/**
 * Every root the registry scans, in emit order. A root that does not exist
 * on disk is skipped, so the native package can land after this script
 * already knows about it.
 */
const SOURCE_ROOTS: SourceRoot[] = [
	{ src: COMPONENTS_SRC, platform: "web", categories: CATEGORY_DIR_TO_KEY },
	{ src: NATIVE_SRC, platform: "native", categories: NATIVE_CATEGORY_DIR_TO_KEY },
];

/**
 * Schema-only roots — packages that ship their runtime as a publishable
 * npm package and only contribute registry **metadata** (no per-component
 * `.tsx` source to copy into consumers' projects). Each entry maps a flat
 * directory of `<name>.schema.ts` files to a registry category.
 *
 * The motion package is the first one of these: `<Motion.div>` is real
 * code in `@hex-core/motion`, but `npx hex add motion` doesn't copy
 * source — it installs the npm package via `dependencies.npm`.
 */
const SCHEMA_ONLY_ROOTS: Array<{ dir: string; category: string }> = [
	{ dir: path.join(ROOT, "packages/motion/src/schemas"), category: "motion" },
	// AI Kit hooks (Phase 3+) ship runtime from `@hex-core/components` itself —
	// the schema is metadata only; the CLI adds the npm dep via dependencies.npm
	// and the consumer imports from the existing `@hex-core/components` install.
	{ dir: path.join(COMPONENTS_SRC, "hooks/schemas"), category: "hook" },
];

/**
 * Discover all component schema files across every source root and the
 * schema-only roots.
 * @returns An array of schema file descriptors with category, name, platform and file paths
 */
function findSchemaFiles(): SchemaFile[] {
	const results: SchemaFile[] = [];

	// Component roots — each schema has a sibling .tsx the registry copies.
	for (const root of SOURCE_ROOTS) {
		if (!fs.existsSync(root.src)) continue;
		const libFiles = readLibFiles(path.join(root.src, "lib"));

		for (const [dirName, categoryKey] of Object.entries(root.categories)) {
			const categoryDir = path.join(root.src, dirName);
			if (!fs.existsSync(categoryDir)) continue;

			// Sorted: readdir order is filesystem-dependent (APFS vs ext4), and
			// this order reaches the committed registry/. CI diffs that artifact.
			for (const componentDir of fs.readdirSync(categoryDir).sort()) {
				const fullDir = path.join(categoryDir, componentDir);
				if (!fs.statSync(fullDir).isDirectory()) continue;

				const schemaFile = path.join(fullDir, `${componentDir}.schema.ts`);
				const componentFile = path.join(fullDir, `${componentDir}.tsx`);

				if (fs.existsSync(schemaFile) && fs.existsSync(componentFile)) {
					results.push({
						category: categoryKey,
						name: componentDir,
						platform: root.platform,
						schemaPath: schemaFile,
						componentPath: componentFile,
						libFiles,
					});
				}
			}
		}
	}

	// Schema-only roots — flat directories of `<name>.schema.ts` files.
	for (const root of SCHEMA_ONLY_ROOTS) {
		if (!fs.existsSync(root.dir)) continue;
		for (const file of fs.readdirSync(root.dir).sort()) {
			if (!file.endsWith(".schema.ts")) continue;
			const name = file.replace(/\.schema\.ts$/, "");
			results.push({
				category: root.category,
				name,
				platform: "web",
				schemaPath: path.join(root.dir, file),
				componentPath: null,
				libFiles: [],
			});
		}
	}

	return results;
}

/**
 * Load the exported definition object from a schema or recipe module.
 *
 * The authoring convention is `export const <x>Schema = { ... }` for
 * components and `export const <x>Recipe = { ... }` for recipes. This
 * imports the module for real (the script runs under `tsx`) rather than
 * slicing the object literal out of the source text, so schema files are
 * free to reference imported constants, shared fragments and computed
 * values. The returned object is typed as `unknown`; callers must
 * validate it through a Zod schema before use.
 * @param filePath - Absolute path to the source file
 * @param suffix - Which export convention to look for
 * @returns The exported definition as `unknown`, or null if none is found
 */
async function loadDefinition(
	filePath: string,
	suffix: "Schema" | "Recipe",
): Promise<unknown> {
	let mod: unknown;
	try {
		mod = await import(pathToFileURL(filePath).href);
	} catch (err) {
		console.error(`  ERROR: Could not import ${path.relative(ROOT, filePath)}`, err);
		return null;
	}
	if (typeof mod !== "object" || mod === null) {
		console.error(`  ERROR: ${path.relative(ROOT, filePath)} is not a module namespace`);
		return null;
	}
	const exports: Record<string, unknown> = { ...mod };

	// EXACTLY ONE, or refuse. The previous rule took the alphabetically-first
	// match: deterministic, but arbitrary — and arbitrary in a direction nobody
	// would predict, because `Object.keys().sort()` puts every capitalised name
	// ahead of every camelCase one. A schema file that grew a Zod
	// `PropsSchema` beside its `buttonSchema` would have silently shipped the
	// Zod object as the component definition, to be rejected downstream by a
	// validator pointing at the wrong thing.
	//
	// All 159 schemas and every recipe export exactly one, so uniqueness costs
	// nothing today and turns that class of mistake into a build error naming
	// both candidates. Name the second export something that does not end in
	// `${suffix}`, or move it to a sibling module.
	const matches = Object.keys(exports)
		.filter((k) => k.endsWith(suffix))
		.sort();
	if (matches.length === 0) {
		console.error(`  ERROR: ${path.relative(ROOT, filePath)} exports no \`*${suffix}\` binding`);
		return null;
	}
	if (matches.length > 1) {
		console.error(
			`  ERROR: ${path.relative(ROOT, filePath)} exports ${String(matches.length)} ` +
				`\`*${suffix}\` bindings (${matches.join(", ")}) — exactly one is required so the ` +
				`definition picked is never a coin flip.`,
		);
		return null;
	}
	return exports[matches[0]];
}

/**
 * Read a component source file as a UTF-8 string.
 * @param filePath - Absolute path to the component file
 * @returns The file contents as a string
 */
function readComponentSource(filePath: string): string {
	return fs.readFileSync(filePath, "utf-8");
}

/**
 * Measure what installing a component actually costs an LLM, in tokens.
 *
 * Counts the component's own source plus the dependency files unique to
 * it, and deliberately excludes `type: "lib"` — every item bundles the
 * same shared `lib/*.ts`, so including them would add a flat ~2.4k to
 * every component and destroy the ranking signal the budget exists for.
 *
 * Schema-only items (motion, hooks) ship no source to measure, so their
 * author-declared value stands.
 *
 * Replaces 161 hand-typed integers that nothing recomputed and that had
 * drifted badly — `data-table` declared 820 against a real 2,269.
 * @param files - The item's emitted file list
 * @param declared - The author-declared budget, used as the fallback
 * @returns The measured token count, or `declared` when there is no source
 */
function deriveTokenBudget(
	files: Array<{ content: string; type: string }>,
	declared: number | undefined,
): number | undefined {
	const measurable = files.filter((f) => f.type !== "lib");
	if (measurable.length === 0) return declared;
	return encode(measurable.map((f) => f.content).join("\n")).length;
}

/**
 * Colour-ish token names, longest first so `primary-foreground` is matched
 * before `primary`. Read from the live theme rather than hardcoded, and
 * filtered to the tokens that appear as Tailwind colour utilities — spacing,
 * font and duration scales are consumed as `p-4` / `text-sm`, which say
 * nothing about which semantic colour a component paints with.
 */
const COLOUR_TOKENS: string[] = Object.entries(defaultTheme.tokens.light)
	.filter(([, token]) => extractTokenType(token) === "color")
	.map(([key]) => key)
	.sort((a, b) => b.length - a.length);

/** Utility prefixes that take a colour token in Tailwind. */
const COLOUR_UTILITIES = ["bg", "text", "border", "from", "via", "to", "fill", "stroke", "ring", "shadow", "decoration", "outline", "accent", "caret", "divide", "placeholder"];

/**
 * Read the `type` off a theme token without asserting its shape.
 * @param token - A token value from a theme's token set
 * @returns The token's declared type, when it has one
 */
function extractTokenType(token: unknown): string | undefined {
	if (typeof token === "object" && token !== null && "type" in token) {
		const { type } = token;
		return typeof type === "string" ? type : undefined;
	}
	return undefined;
}

/**
 * Derive the semantic colour tokens a component actually paints with, by
 * reading its source.
 *
 * Only used for React Native items. `deriveNativeSchema` inherits
 * `tokensUsed` from the web schema by default, and every derived schema took
 * it verbatim — so 13 native items advertised the `ring` token that no native
 * file uses (there is no focus ring on touch), while `native-message`
 * advertised `accent` and omitted the `primary` its user bubble is painted
 * with. A themer following that list leaves the real tokens undefined.
 *
 * Deliberately NOT applied to web items: their lists are hand-curated, and
 * re-deriving them would rewrite the committed web catalog.
 * @param files - The item's emitted files
 * @returns Sorted token names the source references
 */
function deriveTokensUsed(files: readonly RegistryFile[]): string[] {
	const source = files
		.filter((f) => f.type !== "lib" && /\.tsx?$/.test(f.path))
		.map((f) => f.content)
		.join("\n");
	const found = new Set<string>();
	for (const token of COLOUR_TOKENS) {
		for (const utility of COLOUR_UTILITIES) {
			// A trailing `\b` is NOT enough: the boundary between `d` and `-`
			// is a word boundary, so `\btext-muted\b` matches inside
			// `text-muted-foreground` and five items shipped a `muted` they
			// never paint with. The negated class is what actually stops the
			// prefix match, and it also keeps `shadow-black/5` from matching.
			if (new RegExp(`\\b${utility}-${token}(?![\\w-])`).test(source)) {
				found.add(token);
				break;
			}
		}
		// Direct CSS-variable reads, e.g. inside a style object.
		if (new RegExp(`--${token}(?![\\w-])`).test(source)) found.add(token);
	}
	return [...found].sort();
}

/**
 * Read all TypeScript lib files from a source root's shared lib directory.
 * @param libDir - Absolute path to the root's `lib/` directory
 * @returns An array of file descriptors with relative path, content, and type "lib"
 */
function readLibFiles(libDir: string): RegistryFile[] {
	const files: RegistryFile[] = [];
	if (!fs.existsSync(libDir)) return files;

	for (const file of fs.readdirSync(libDir).sort()) {
		if (file.endsWith(".ts") || file.endsWith(".tsx")) {
			files.push({
				path: `lib/${file}`,
				content: fs.readFileSync(path.join(libDir, file), "utf-8"),
				type: "lib",
			});
		}
	}
	return files;
}

interface RegistryFile {
	path: string;
	content: string;
	type: string;
}

/**
 * Discover sibling/cross-package files a component depends on, so the
 * registry manifest ships them alongside the main component:
 *
 *   1. Co-located `*-variants.{ts,tsx}` siblings — flatten into `components/ui/`.
 *   2. Cross-package variants `from "../<...>/<dir>/<dir>-variants"` — flatten
 *      into `components/ui/<dir>-variants.tsx` so consumers don't need to
 *      install the producing component first.
 *   3. Shared imports `from "../_shared/<name>"` — ship at
 *      `components/_shared/<name>.tsx`, matching `rewriteRegistryImports` rule 3.
 *   4. Same-directory sibling imports `from "./<name>"` (e.g. extracted
 *      utility modules like `./close-unterminated.js`) — flatten into
 *      `components/ui/<name>.ts(x)`. Skips `*-variants` (rule 1 owns
 *      those) and the entry file's self-reference. Keeps the original
 *      extension so pure `.ts` utilities don't masquerade as `.tsx`.
 *
 * Files dedup by target path; the caller appends to `registryItem.files`.
 */
function collectDirectDependencies(
	componentPath: string,
	source: string,
	mainName: string,
): Map<string, { file: RegistryFile; origin: string }> {
	const out = new Map<string, { file: RegistryFile; origin: string }>();
	const componentDir = path.dirname(componentPath);

	// 1. Sibling -variants files in the same directory.
	for (const f of fs.readdirSync(componentDir).sort()) {
		if (!/-variants\.(ts|tsx)$/.test(f)) continue;
		if (f === `${mainName}.tsx`) continue;
		const baseName = f.replace(/\.ts$/, "").replace(/\.tsx$/, "");
		const targetPath = `components/ui/${baseName}.tsx`;
		if (out.has(targetPath)) continue;
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(path.join(componentDir, f), "utf-8"),
				type: "component",
			},
			origin: path.join(componentDir, f),
		});
	}

	// 2. Cross-package variants: `../<...>/<dir>/<dir>-variants[.js]`.
	//    Match `from`, `import`, and `export … from` so static, side-effect,
	//    and re-export shapes all surface their dependencies.
	const xPkgVariants =
		/(?:from|import|export\s+(?:\*|\{[^}]*\})\s+from)\s+["'](?:\.\.\/)+(?:primitives\/|components\/)?([a-z][a-z0-9-]*)\/\1-variants(?:\.js)?["']/g;
	for (const m of source.matchAll(xPkgVariants)) {
		const dirName = m[1];
		const targetPath = `components/ui/${dirName}-variants.tsx`;
		if (out.has(targetPath)) continue;
		const importSpec = m[0].match(/["']([^"']+)["']/)?.[1] ?? "";
		const sourcePath = resolveSourceFile(componentDir, importSpec);
		if (!sourcePath) {
			console.warn(`  Warning: could not locate ${importSpec} from ${mainName}`);
			continue;
		}
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(sourcePath, "utf-8"),
				type: "component",
			},
			origin: sourcePath,
		});
	}

	// 3. _shared imports: `../_shared/<name>[.js]` — same import-shape coverage as rule 2.
	const sharedImports =
		/(?:from|import|export\s+(?:\*|\{[^}]*\})\s+from)\s+["'](?:\.\.\/)+_shared\/([a-z][a-z0-9-]*)(?:\.js)?["']/g;
	for (const m of source.matchAll(sharedImports)) {
		const name = m[1];
		const targetPath = `components/_shared/${name}.tsx`;
		if (out.has(targetPath)) continue;
		const importSpec = m[0].match(/["']([^"']+)["']/)?.[1] ?? "";
		const sourcePath = resolveSourceFile(componentDir, importSpec);
		if (!sourcePath) {
			console.warn(`  Warning: could not locate ${importSpec} from ${mainName}`);
			continue;
		}
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(sourcePath, "utf-8"),
				type: "component",
			},
			origin: sourcePath,
		});
	}

	// 4. Cross-directory component imports: `../<name>/<name>[.js]` and
	//    `../../<category>/<name>/<name>[.js]` — one component composing
	//    another from a sibling or another category directory.
	//
	//    `rewriteRegistryImports` in @hex-core/payload already rewrites
	//    these to `@/components/ui/<name>`, so the consumer's import
	//    resolves — but only if the file is actually shipped alongside it.
	//    Without this rule the item emits a dangling import: `hex add
	//    sources` produced a `sources.tsx` importing a `citation` that was
	//    never written.
	//
	//    `\1` ties the directory name to the file name, which is the
	//    convention every component follows and keeps this from matching
	//    `../_shared/x` (rule 3) or `../<dir>/<dir>-variants` (rule 2).
	const crossDirComponents =
		/(?:from|import|export\s+(?:\*|\{[^}]*\})\s+from)\s+["'](?:\.\.\/)+(?:[a-z][a-z0-9-]*\/)?([a-z][a-z0-9-]*)\/\1(?:\.js)?["']/g;
	for (const m of source.matchAll(crossDirComponents)) {
		const name = m[1];
		if (!name || name === mainName) continue;
		const importSpec = m[0].match(/["']([^"']+)["']/)?.[1] ?? "";
		const sourcePath = resolveSourceFile(componentDir, importSpec);
		if (!sourcePath) {
			console.warn(`  Warning: could not locate ${importSpec} from ${mainName}`);
			continue;
		}
		const ext = sourcePath.endsWith(".tsx") ? ".tsx" : ".ts";
		const targetPath = `components/ui/${name}${ext}`;
		if (out.has(targetPath)) continue;
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(sourcePath, "utf-8"),
				type: "component",
			},
			origin: sourcePath,
		});
	}

	// 4b. Category-level shared modules: `../<name>[.js]` — a single
	//     segment with no directory after it, which is what distinguishes
	//     `../types.js` (the `ai/` category's shared type module) from
	//     `../<name>/<name>.js` (rule 4) and `../lib/utils.js` (shipped
	//     separately as a lib file).
	const categoryModules =
		/(?:from|import|export\s+(?:\*|\{[^}]*\})\s+from)\s+["']\.\.\/([a-z][a-z0-9-]*)(?:\.js)?["']/g;
	for (const m of source.matchAll(categoryModules)) {
		const name = m[1];
		if (!name || name === mainName) continue;
		const importSpec = m[0].match(/["']([^"']+)["']/)?.[1] ?? "";
		const sourcePath = resolveSourceFile(componentDir, importSpec);
		if (!sourcePath) continue;
		const ext = sourcePath.endsWith(".tsx") ? ".tsx" : ".ts";
		const targetPath = `components/ui/${name}${ext}`;
		if (out.has(targetPath)) continue;
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(sourcePath, "utf-8"),
				type: "component",
			},
			origin: sourcePath,
		});
	}

	// 5. Direct same-directory sibling imports: `./<name>[.js]`. Skips
	//    `*-variants` (rule 1) and the entry's own filename. The shipped
	//    file keeps its source extension (.ts vs .tsx) so utility modules
	//    don't pretend to be React components.
	const siblingImports =
		/(?:from|import|export\s+(?:\*|\{[^}]*\})\s+from)\s+["']\.\/([a-z][a-z0-9-]*)(?:\.js)?["']/g;
	for (const m of source.matchAll(siblingImports)) {
		const name = m[1];
		if (!name) continue;
		if (name === mainName) continue;
		if (/-variants$/.test(name)) continue;
		const importSpec = m[0].match(/["']([^"']+)["']/)?.[1] ?? "";
		const sourcePath = resolveSourceFile(componentDir, importSpec);
		if (!sourcePath) {
			console.warn(`  Warning: could not locate ${importSpec} from ${mainName}`);
			continue;
		}
		const ext = sourcePath.endsWith(".tsx") ? ".tsx" : ".ts";
		const targetPath = `components/ui/${name}${ext}`;
		if (out.has(targetPath)) continue;
		out.set(targetPath, {
			file: {
				path: targetPath,
				content: fs.readFileSync(sourcePath, "utf-8"),
				type: "component",
			},
			origin: sourcePath,
		});
	}

	return out;
}

/**
 * Every file a registry item must ship, following imports transitively.
 *
 * `collectDirectDependencies` only sees the entry component's own source.
 * That is not enough: pulling in `button.tsx` also has to pull in the
 * `button-variants.tsx` it imports, and pulling in `command.tsx` has to
 * pull in `dialog.tsx`. Walking the closure is what makes an installed
 * item actually compile.
 *
 * Before this walk, 23 items shipped dangling imports — `hex add
 * auth-sign-in-split` wrote a file importing six components that were
 * never written beside it.
 *
 * Dedups by target path, and tracks visited source paths so a cycle
 * between two components cannot loop forever.
 * @param componentPath - Absolute path to the item's entry source file
 * @param source - The entry file's contents
 * @param mainName - The item's slug, used to skip self-references
 * @returns Every file to ship, entry excluded (the caller adds it)
 */
function discoverDependencies(
	componentPath: string,
	source: string,
	mainName: string,
): RegistryFile[] {
	const out = new Map<string, RegistryFile>();
	const queue: Array<{ filePath: string; source: string }> = [
		{ filePath: componentPath, source },
	];
	const visited = new Set<string>([componentPath]);

	while (queue.length > 0) {
		const next = queue.shift();
		if (!next) break;
		for (const [targetPath, { file, origin }] of collectDirectDependencies(
			next.filePath,
			next.source,
			mainName,
		)) {
			if (!out.has(targetPath)) out.set(targetPath, file);
			if (visited.has(origin)) continue;
			visited.add(origin);
			queue.push({ filePath: origin, source: file.content });
		}
	}

	return [...out.values()];
}


/**
 * Resolve a relative `.js`-suffixed monorepo import to an actual `.ts(x)`
 * file on disk. Tries `.ts` first, then `.tsx`. Returns null if neither
 * exists — callers warn and skip rather than crashing the build.
 */
function resolveSourceFile(fromDir: string, spec: string): string | null {
	const stripped = spec.replace(/\.js$/, "");
	const base = path.resolve(fromDir, stripped);
	for (const ext of [".ts", ".tsx"]) {
		const candidate = `${base}${ext}`;
		if (fs.existsSync(candidate)) return candidate;
	}
	return null;
}

/**
 * Work out an item's dependencies from the code it ships, and add whatever
 * the schema declares on top. Schemas may omit `dependencies`: before this ran,
 * eight items did, and `hex add approval-card` copied files that import Radix
 * while reporting "0 deps would be installed".
 *
 * `npm` covers every shipped file, plus the `lib/` modules those files reach.
 * `internal` covers the entry file alone, because each component it names
 * brings its own. Packages declared as a peer stay a peer.
 * @param declared - The schema's own `dependencies`
 * @param files - The item's emitted files, entry first
 * @param componentPath - Absolute path to the entry source file
 * @param srcRoot - Source root that internal paths are relative to
 * @returns The complete dependencies block
 */
function deriveDependencies(
	declared: ComponentSchemaDefinition["dependencies"],
	files: readonly RegistryFile[],
	componentPath: string | null,
	srcRoot: string,
): ComponentSchemaDefinition["dependencies"] {
	const entry = files[0];
	if (componentPath === null || !entry) return declared;

	const npm = new Set(declared.npm);
	const peer = new Set(declared.peer);
	const known = new Set(
		[...npm, ...peer, ...(declared.heavyPeer ?? []).map((p) => p.name)].map(packageName),
	);
	for (const name of collectNpmImports(files)) {
		if (known.has(name)) continue;
		if (name === "react" || name === "react-dom") {
			peer.add(name);
			// Every web item names both: rendering React on the web needs both.
			if (srcRoot === COMPONENTS_SRC) peer.add("react-dom");
		}
		else npm.add(name);
	}

	const internal = new Set(declared.internal);
	for (const spec of runtimeImports(entry.content)) {
		if (!spec.startsWith(".")) continue;
		const source = resolveSourceFile(path.dirname(componentPath), spec);
		if (!source) continue;
		const dep = path.relative(srcRoot, source).split(path.sep).join("/").replace(/\.tsx?$/, "");
		if (internalDepToSlug(dep) !== null && path.dirname(dep).endsWith(`/${path.basename(dep)}`)) internal.add(dep);
	}
	return { ...declared, npm: [...npm], internal: [...internal], peer: [...peer] };
}

// ─── Main ───

console.log("Building Hex Core registry...\n");

const schemaFiles = findSchemaFiles();

interface RegistryIndexItem {
	name: string;
	displayName: string;
	description: string;
	category: string;
	subcategory?: string;
	/** Present only for native items; web is the default and stays unemitted. */
	platform?: Platform;
	tags: string[];
	internalDeps: string[];
	tokenBudget?: number;
}

const indexItems: RegistryIndexItem[] = [];

/**
 * Map of compiled components keyed by slug. Recipe compilation reads from
 * this map to derive checklist items from each step's `ai.commonMistakes`
 * and `ai.accessibilityNotes`, so recipes stay consistent with the live
 * component metadata without the author copying any strings by hand.
 */
interface CompiledComponent {
	name: string;
	displayName: string;
	commonMistakes: string[];
	accessibilityNotes: string;
}

const componentsBySlug = new Map<string, CompiledComponent>();

for (const sf of schemaFiles) {
	console.log(`Processing: ${sf.name} (${sf.category})`);

	const raw = await loadDefinition(sf.schemaPath, "Schema");
	if (!raw) {
		console.error(`  ERROR: Failed to load schema for ${sf.name}`);
		continue;
	}

	const parsed = componentSchemaDefinition.safeParse(raw);
	if (!parsed.success) {
		console.error(`  ERROR: Schema validation failed for ${sf.name}`);
		console.error(`  ${parsed.error.message}`);
		continue;
	}
	const schema: ComponentSchemaDefinition = parsed.data;

	// The folder decides the platform and the item name follows from it:
	// `packages/native/src/primitives/button/` must export `native-button`.
	// Anything else is a schema copied between packages without its name
	// or platform updated, which would silently overwrite the web item.
	const expectedName = sf.platform === "native" ? toNativeSlug(sf.name) : sf.name;
	if (schema.name !== expectedName) {
		console.error(
			`  ERROR: ${path.relative(ROOT, sf.schemaPath)} exports name "${schema.name}" but its folder requires "${expectedName}"`,
		);
		continue;
	}
	// Absent means web — the same rule the emitted JSON follows.
	const declaredPlatform: Platform = schema.platform ?? "web";
	if (declaredPlatform !== sf.platform) {
		console.error(
			`  ERROR: ${path.relative(ROOT, sf.schemaPath)} declares platform "${declaredPlatform}" but lives in a "${sf.platform}" root`,
		);
		continue;
	}

	// Schema-only items (motion) ship no source files — the runtime lives in
	// a sibling npm package declared via `dependencies.npm`. Component-source
	// items copy their `.tsx` plus discovered dependency files plus libs.
	const itemFiles =
		sf.componentPath === null
			? []
			: (() => {
					const componentSource = readComponentSource(sf.componentPath);
					const dependencyFiles = discoverDependencies(
						sf.componentPath,
						componentSource,
						sf.name,
					);
					return [
						{
							path: `components/ui/${sf.name}.tsx`,
							content: componentSource,
							type: "component",
						},
						...dependencyFiles,
						...sf.libFiles,
					];
				})();

	const dependencies = deriveDependencies(
		schema.dependencies,
		itemFiles,
		sf.componentPath,
		sf.platform === "native" ? NATIVE_SRC : COMPONENTS_SRC,
	);

	const ai = { ...schema.ai, tokenBudget: deriveTokenBudget(itemFiles, schema.ai.tokenBudget) };

	// `platform` is emitted only when it is not the default, so every
	// existing web item stays byte-identical. Readers of the raw JSON treat
	// a missing field as "web"; the Zod schema fills the default on parse.
	const platformField = declaredPlatform === "native" ? { platform: declaredPlatform } : {};

	// Build the registry item
	const registryItem = {
		$schema: "https://hex-core.dev/schema/registry-item.json",
		name: schema.name,
		displayName: schema.displayName,
		description: schema.description,
		category: schema.category,
		subcategory: schema.subcategory,
		version: "0.1.0",
		framework: "react" as const,
		...platformField,
		props: schema.props,
		variants: schema.variants,
		slots: schema.slots,
		files: itemFiles,
		dependencies,
		// Native items derive this from their own source; see deriveTokensUsed.
		tokensUsed: declaredPlatform === "native" && itemFiles.length > 0 ? deriveTokensUsed(itemFiles) : schema.tokensUsed,
		examples: schema.examples,
		ai,
		tags: schema.tags,
	};

	// Write individual registry item, keyed by the item name (which carries
	// the `native-` prefix) rather than the folder name, so `native-button`
	// and `button` never share a file.
	const itemPath = path.join(ITEMS_OUT, `${schema.name}.json`);
	fs.writeFileSync(itemPath, JSON.stringify(registryItem, null, 2));
	console.log(`  → ${path.relative(ROOT, itemPath)}`);

	indexItems.push({
		name: schema.name,
		displayName: schema.displayName,
		description: schema.description,
		category: schema.category,
		subcategory: schema.subcategory,
		...platformField,
		tags: schema.tags,
		internalDeps: dependencies.internal,
		tokenBudget: ai.tokenBudget,
	});

	componentsBySlug.set(schema.name, {
		name: schema.name,
		displayName: schema.displayName,
		commonMistakes: schema.ai.commonMistakes,
		accessibilityNotes: schema.ai.accessibilityNotes,
	});
}

// Write registry index
const registryIndex = {
	$schema: "https://hex-core.dev/schema/registry.json",
	name: "hex-core",
	version: "0.1.0",
	description: "Hex Core — AI-native component library for LLMs and humans",
	homepage: "https://hex-core.dev",
	items: indexItems,
};

const indexPath = path.join(REGISTRY_OUT, "registry.json");
fs.writeFileSync(indexPath, JSON.stringify(registryIndex, null, 2));

console.log(`\n✓ Registry built: ${indexItems.length} components`);
console.log(`  Index: ${path.relative(ROOT, indexPath)}`);

// ─── Recipes ───

interface RecipeIndexEntry {
	slug: string;
	kind: "component" | "page";
	pageType?: "landing" | "app" | "ecommerce";
	title: string;
	summary: string;
	tags: string[];
	components: string[];
	tokenBudget?: number;
}

/**
 * Slug-ify an arbitrary string into a stable checklist-item id. Lowercases,
 * keeps alphanumerics, replaces everything else with a hyphen, collapses
 * runs of hyphens, and trims to avoid id collisions when two derived
 * mistakes happen to start identically.
 * @param input - Text to convert into a slug
 * @returns A lowercase hyphenated slug (always non-empty, trimmed to 48 chars)
 */
function slugify(input: string): string {
	const raw = input
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
	return raw.length > 0 ? raw : "item";
}

console.log("\nBuilding Hex Core recipes...\n");

const recipeIndex: RecipeIndexEntry[] = [];

if (fs.existsSync(RECIPES_SRC)) {
	const recipeFiles = fs
		.readdirSync(RECIPES_SRC)
		.filter((f) => f.endsWith(".recipe.ts"))
		.sort();

	for (const file of recipeFiles) {
		const fullPath = path.join(RECIPES_SRC, file);
		const raw = await loadDefinition(fullPath, "Recipe");
		if (!raw) {
			console.error(`  ERROR: Failed to load recipe ${file}`);
			continue;
		}

		const parsed = recipeSchemaDefinition.safeParse(raw);
		if (!parsed.success) {
			console.error(`  ERROR: Recipe validation failed for ${file}`);
			console.error(`  ${parsed.error.message}`);
			continue;
		}
		const recipe = parsed.data;

		// Component slugs this recipe depends on: flat `steps` for component
		// recipes, ordered section `block`s for page recipes. The Zod schema's
		// superRefine guarantees the correct field is populated for each kind,
		// but the fields are independent — branching here keeps us honest.
		const referencedSlugs =
			recipe.kind === "page"
				? recipe.sections.map((s) => s.block)
				: recipe.steps.map((s) => s.component);
		const unknownSlugs = referencedSlugs.filter((slug) => !componentsBySlug.has(slug));
		if (unknownSlugs.length > 0) {
			console.error(
				`  ERROR: Recipe "${recipe.slug}" references unknown components: ${unknownSlugs.join(", ")}`,
			);
			continue;
		}

		// Derive checklist items from each referenced component's metadata
		// (steps + section blocks), in declaration order, deduped by id.
		const usedIds = new Set(recipe.checklist.map((c) => c.id));
		const derived: RecipeChecklistItem[] = [];

		for (const slug of referencedSlugs) {
			const comp = componentsBySlug.get(slug);
			if (!comp) continue;

			for (const mistake of comp.commonMistakes) {
				const id = `${slug}-${slugify(mistake)}`;
				if (usedIds.has(id)) continue;
				usedIds.add(id);
				derived.push({
					id,
					check: `[${comp.displayName}] Avoid: ${mistake}`,
					severity: "warn",
					source: "derived-mistake",
				});
			}

			const a11y = comp.accessibilityNotes;
			if (a11y.trim().length > 0) {
				const id = `${slug}-a11y`;
				if (!usedIds.has(id)) {
					usedIds.add(id);
					derived.push({
						id,
						check: `[${comp.displayName}] A11y: ${a11y}`,
						severity: "warn",
						source: "derived-a11y",
					});
				}
			}
		}

		// Derived, not declared: a recipe's platform is a fact about the items
		// it installs, and asking an author to keep a second copy of that in
		// sync is how the two drift. Emitted only when native, so every
		// existing web recipe file stays byte-identical.
		const recipePlatform = referencedSlugs.length > 0 && referencedSlugs.every(isNativeSlug)
			? ("native" as const)
			: undefined;

		const compiled = {
			$schema: "https://hex-core.dev/schema/recipe.json",
			slug: recipe.slug,
			kind: recipe.kind,
			title: recipe.title,
			summary: recipe.summary,
			tags: recipe.tags,
			brief: recipe.brief,
			steps: recipe.steps,
			pageType: recipe.pageType,
			theme: recipe.theme,
			sections: recipe.sections,
			layout: recipe.layout,
			checklist: [...recipe.checklist, ...derived],
			example: recipe.example,
			tokenBudget: recipe.tokenBudget,
			platform: recipePlatform,
		};

		const outPath = path.join(RECIPES_OUT, `${recipe.slug}.json`);
		fs.writeFileSync(outPath, JSON.stringify(compiled, null, 2));
		console.log(`  → ${path.relative(ROOT, outPath)}`);

		recipeIndex.push({
			slug: recipe.slug,
			kind: recipe.kind,
			pageType: recipe.pageType,
			title: recipe.title,
			summary: recipe.summary,
			tags: recipe.tags,
			components: referencedSlugs,
			tokenBudget: recipe.tokenBudget,
			platform: recipePlatform,
		});
	}
}

const recipesIndexPath = path.join(REGISTRY_OUT, "recipes.json");
fs.writeFileSync(
	recipesIndexPath,
	JSON.stringify(
		{
			$schema: "https://hex-core.dev/schema/recipes.json",
			name: "hex-core",
			version: "0.1.0",
			items: recipeIndex,
		},
		null,
		2,
	),
);

console.log(`\n✓ Recipes built: ${recipeIndex.length} recipes`);
console.log(`  Index: ${path.relative(ROOT, recipesIndexPath)}`);
