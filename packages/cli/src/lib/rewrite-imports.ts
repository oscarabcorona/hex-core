import { type AliasConfig, rewriteRegistryImports } from "@hex-core/payload";
import type { TailwindVersion } from "./detect-tailwind.js";

/**
 * Import-rewriting for registry sources. The implementation moved to
 * `@hex-core/payload` so the CLI, MCP `scaffold_poc`, and the POC builder
 * all rewrite identically; this module re-exports it to keep the CLI's
 * historical import path (`../lib/rewrite-imports.js`) stable.
 */
export { type AliasConfig, DEFAULT_ALIASES } from "@hex-core/payload";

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
 * @param tailwind - Tailwind version found in the project
 * @returns Source ready to write
 */
export function renderRegistrySource(content: string, aliases: AliasConfig, tailwind: TailwindVersion): string {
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
