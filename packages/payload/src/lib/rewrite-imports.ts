/**
 * Import-path aliases a consumer's project uses, mirroring the `aliases`
 * block of `hex.config.json`. Consumed by `rewriteRegistryImports` when
 * rewriting registry sources for a target project.
 */
export interface AliasConfig {
	components: string;
	lib: string;
	/**
	 * Optional — `hex init` no longer writes this by default since no registry
	 * item imports from a `hooks/` path. Kept on the type for consumers who
	 * extended their `hex.config.json` manually.
	 */
	hooks?: string;
}

/**
 * Default aliases — the values `hex init` writes into a fresh `hex.config.json`.
 * Used when no config is present so `add` still produces resolvable imports.
 */
export const DEFAULT_ALIASES: AliasConfig = {
	components: "@/components",
	lib: "@/lib",
};

/**
 * Rewrite the monorepo-source-style imports the registry ships into the
 * paths a consumer's project actually has, and drop the `.js` suffix that
 * only resolves under `moduleResolution: "bundler" | "node16"` and is not
 * idiomatic in TS source either way.
 *
 * Registry source style (what we get):
 *   import { cn } from "../../lib/utils.js"
 *   import { Command, ... } from "../command/command.js"        // sibling-dir
 *   import { Button } from "../../primitives/button/button.js"  // legacy primitive
 *   import { ... } from "../_shared/layout-variants.js"
 *   import { buttonVariants } from "./button-variants.js"       // sibling-file (extracted CVA)
 *   import { buttonVariants } from "../../primitives/button/button-variants.js"  // cross-pkg variants
 *
 * After rewrite (with @/-style aliases):
 *   import { cn } from "@/lib/utils"
 *   import { Command, ... } from "@/components/ui/command"
 *   import { Button } from "@/components/ui/button"
 *   import { ... } from "@/components/_shared/layout-variants"
 *   import { buttonVariants } from "@/components/ui/button-variants"
 */
export function rewriteRegistryImports(content: string, aliases: AliasConfig = DEFAULT_ALIASES): string {
	let out = content;

	// 1. Anything-depth-of-"../" then "lib/<name>[.js]" → aliases.lib + "/<name>".
	//
	//    The name is a CAPTURE, not the literal `utils`. It was hardcoded, and
	//    the registry ships three lib modules: `utils`, `color` and
	//    `chart-palette`. The latter two therefore reached consumers still
	//    spelled `../../lib/chart-palette`, which resolves only because the
	//    default aliases happen to put `components/` and `lib/` under one
	//    parent. Any consumer whose `hex.config.json` points `lib` somewhere
	//    else — the whole reason that key exists — got a broken import in eight
	//    items, while `utils` in the same file resolved fine.
	//
	//    One segment after `lib/`, matching what the registry emits; a nested
	//    `lib/a/b` would need a second arm and does not exist today.
	out = out.replace(
		/(["'])(?:\.\.\/)+lib\/([a-z][a-z0-9-]*)(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.lib}/${name}${q}`,
	);

	// 2. Sibling-component-directory imports: "../<name>/<name>[.js]",
	//    "../../primitives/<name>/<name>[.js]", or
	//    "../../components/<name>/<name>[.js]" → components/ui/<name>. The
	//    `components/` arm is what blocks need: a block at
	//    `blocks/<slug>/<slug>.tsx` importing a molecule lives two segments
	//    deep, so its specifier resolves to `../../components/alert/alert`
	//    rather than the single-`..` sibling shape primitives use. The
	//    capture forces the directory and file slug to match (registry
	//    convention — guards against rewriting unrelated paths).
	out = out.replace(
		/(["'])(?:\.\.\/)+(?:primitives\/|components\/)?([a-z][a-z0-9-]*)\/\2(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.components}/ui/${name}${q}`,
	);

	// 3. Shared internal modules: "../_shared/<name>[.js]" → components/_shared/<name>.
	out = out.replace(
		/(["'])(?:\.\.\/)+_shared\/([a-z][a-z0-9-]*)(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.components}/_shared/${name}${q}`,
	);

	// 4a. Cross-package variants `../<...>/<dir>/<dir>-variants[.js]` — the
	//     file slug differs from the dir slug, so rule 2's `\2` backreference
	//     skips it. Flatten to components/ui/<dir>-variants for consumers.
	out = out.replace(
		/(["'])(?:\.\.\/)+(?:primitives\/|components\/)?([a-z][a-z0-9-]*)\/\2-variants(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.components}/ui/${name}-variants${q}`,
	);

	// 4b. Sibling variants `./<slug>-variants` — alias the relative path so
	//     resolution stays consistent with the rest of components/ui/.
	out = out.replace(
		/(["'])\.\/([a-z][a-z0-9-]*-variants)(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.components}/ui/${name}${q}`,
	);

	// 4c. Category-level shared modules: "../<name>[.js]" — a single segment
	//     with nothing after it. This is the `ai/types.ts` shape, which the
	//     registry ships flat as components/ui/<name>. Ordering matters: it
	//     runs after rules 2 and 4a, whose patterns require a second path
	//     segment, so `../button/button` and `../button/button-variants`
	//     are already rewritten and cannot reach here. `../lib/utils` and
	//     `../_shared/x` are likewise excluded — the first has a trailing
	//     segment, the second starts with an underscore.
	out = out.replace(
		/(["'])\.\.\/([a-z][a-z0-9-]*)(?:\.js)?\1/g,
		(_, q, name) => `${q}${aliases.components}/ui/${name}${q}`,
	);

	// 5. Any remaining relative import ending in `.js` — drop the suffix.
	//    Restricted to specifiers that begin with `.` so bare specifiers
	//    (`react`, `@radix-ui/...`) are untouched.
	out = out.replace(
		/((?:from|import)\s+(?:type\s+)?[^"'`]*?["']\.[^"']*?)\.js(["'])/g,
		"$1$2",
	);
	out = out.replace(
		/(export\s+[^"'`]*?from\s+["']\.[^"']*?)\.js(["'])/g,
		"$1$2",
	);

	return out;
}

/** The `duration-*` steps Tailwind v3 has. */
const V3_DURATIONS = [75, 100, 150, 200, 300, 500, 700, 1000];

/**
 * Turn a registry source file into what the project gets on disk: imports
 * follow its aliases, and class names match its Tailwind version. Tailwind 4
 * renamed the class that hides an outline but keeps it in forced colors:
 * v3 has no `outline-hidden`, and its `outline-none` does the same. With the
 * animation plugin, v3 also has two `duration-*` utilities and skips a
 * variable as ambiguous, so the variable's default becomes a plain step. A
 * caller's own `duration-*` can still replace that one.
 * @param content - Source as shipped in the registry
 * @param aliases - The project's import aliases
 * @param tailwind - Tailwind version of the project; only `v3` changes class names
 * @returns Source ready to write
 */
export function renderRegistrySource(content: string, aliases: AliasConfig, tailwind: "v3" | "v4" | "missing"): string {
	const source = rewriteRegistryImports(content, aliases);
	if (tailwind !== "v3") return source;
	return source
		.replace(/\boutline-hidden\b/g, "outline-none")
		.replace(/(?<![\w-])duration-\[var\([\w-]+,\s*(\d+)ms\)\]/g, (_, ms) => {
			const nearest = V3_DURATIONS.reduce((best, step) =>
				Math.abs(step - Number(ms)) < Math.abs(best - Number(ms)) ? step : best,
			);
			return `duration-${nearest}`;
		});
}
