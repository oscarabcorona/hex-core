import * as fs from "node:fs";
import * as path from "node:path";
import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

const PRESETS_DIR = path.resolve(import.meta.dirname, "src/presets");

/**
 * Build the entry map: the main barrel + one entry per voltagent
 * preset. Per-preset entries let Studio (and any consumer with a
 * known set of theme slugs) deep-import a single brand without
 * pulling the full 1.6MB catalog. The barrel still works for
 * "pick from anything" UIs.
 * @returns Output name → source file, for every entry above
 */
function buildEntries(): Record<string, string> {
	const entries: Record<string, string> = { index: "src/index.ts" };
	if (fs.existsSync(PRESETS_DIR)) {
		const files = fs.readdirSync(PRESETS_DIR);
		for (const file of files) {
			if (!file.endsWith(".ts")) continue;
			if (file === "index.ts") continue;
			const slug = file.replace(/\.ts$/, "");
			entries[`presets/${slug}`] = `src/presets/${file}`;
		}
		// Also surface the per-brief markdown strings as deep imports so
		// consumers can pull a single brief without the theme tokens.
		const briefsDir = path.join(PRESETS_DIR, "_briefs");
		if (fs.existsSync(briefsDir)) {
			for (const file of fs.readdirSync(briefsDir)) {
				if (!file.endsWith(".ts")) continue;
				const slug = file.replace(/\.ts$/, "");
				entries[`presets/_briefs/${slug}`] = `src/presets/_briefs/${file}`;
			}
		}
		entries["presets/index"] = "src/presets/index.ts";
	}
	return entries;
}

export default defineConfig(
	library({
		entry: buildEntries(),
		platform: "neutral",
		// Rolldown splits shared code into chunks by default, which is what
		// makes `loadThemeBrief`'s dynamic imports code-split. Inlining every
		// brief into the barrel (~1.6MB) would defeat tree-shaking.
		deps: { neverBundle: ["@hex-core/registry", "@hex-core/tokens"] },
	}),
);
