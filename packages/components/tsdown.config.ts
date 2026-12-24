import * as path from "node:path";
import fg from "fast-glob";
import { defineConfig, type Rolldown } from "tsdown";
import { selfContainedEntries } from "../../tsdown.base.js";

/**
 * Per-component file split (1.4.0+).
 *
 * Before: a single `dist/index.js` with a `banner: { js: '"use client";' }`
 * forcing the whole 365K bundle to be a Client Component. Importing any single
 * component poisoned the consumer's RSC tree.
 *
 * After: one entry per component file. Each source file declares its own
 * `"use client"` directive at the top if (and only if) it actually needs one.
 * Pure-visual components (Badge, Card, Stack, Cluster, Grid, Skeleton,
 * Pagination, Timeline, Stepper, Input, Textarea, etc.) ship without the
 * directive and are RSC-safe — consumers can render `<Card>...</Card>` in a
 * Server Component without forcing the subtree client-side.
 *
 * `import { Button } from "@hex-core/components"` goes through the `index`
 * entry, which only re-exports those files (see `mainEntryReExports`), so it
 * loads the same modules as `@hex-core/components/button`.
 */

const entryFiles = fg.sync(
	[
		"src/index.ts",
		"src/schemas.ts",
		"src/primitives/*/*.tsx",
		"src/components/*/*.tsx",
		"src/ai/*/*.tsx",
		"src/artifacts/*/*.tsx",
		"src/blocks/*/*.tsx",
		// Hooks (Phase 3+): plain .ts files (no JSX). Each hook is its own entry
		// so RSC-safe consumers can deep-import a single hook without pulling
		// the rest of the AI Kit through the barrel.
		"src/hooks/*/*.ts",
		// Pure helpers — `cn`, the HSL colour utilities, the chart palette.
		// They have no client dependency, so a Server Component can call them.
		"src/lib/*.ts",
		// Variants kept apart from their client component, so a Server
		// Component can call them too: `button.js` is a client file, and the
		// server can't call a function that comes from one.
		"src/{primitives,components}/*/*-variants.ts",
	],
	{
		// Demos are colocated with their component (one folder holds the
		// component, its schema, its test and its demo) but exist to document
		// the library, not to ship inside it — the docs site imports them from
		// workspace source, so they stay out of the tarball.
		ignore: [
			"**/*.test.tsx",
			"**/*.test.ts",
			"**/*.schema.ts",
			"**/*.demo.tsx",
			"**/_shared/**",
		],
		cwd: import.meta.dirname,
		absolute: false,
	},
);

const entry = Object.fromEntries(
	entryFiles.map((relPath) => {
		// "src/index.ts"  → "index"
		// "src/primitives/button/button.tsx" → "button"
		// "src/components/data-table/data-table.tsx" → "data-table"
		const base = path.basename(relPath, path.extname(relPath));
		return [base, relPath];
	}),
);

/**
 * The mock adapter the auth blocks' examples use. Built as a client file: a
 * server page passes it as a prop to a client block, and React rejects plain
 * functions there.
 */
const authAdapter = { "auth-adapter": "src/blocks/_shared/auth-adapter.ts" };

/**
 * Packages and sibling islands that stay imports instead of being bundled.
 * Shared by the JS and the types builds so both resolve the same graph.
 */
const neverBundle: (string | RegExp)[] = [
		"react",
		"react-dom",
		"react-hook-form",
		"@hookform/resolvers",
		"zod",
		"@tanstack/react-table",
		"@tanstack/table-core",
		"sonner",
		"react-day-picker",
		"date-fns",
		"cmdk",
		"input-otp",
		"vaul",
		"react-resizable-panels",
		"@xterm/xterm",
		"reactflow",
		"wavesurfer.js",
		"mermaid",
		// AI Kit Phase 3 — heavyPeer per registry schema; consumers opt in via
		// `hex add use-ai-chat` (CLI shows the bundle cost prompt). Externalizing
		// here keeps consumers who never touch `useAIChat` from paying for it.
		"@ai-sdk/react",
		"ai",
		"d3-chord",
		"d3-hierarchy",
		"d3-sankey",
		"d3-shape",
		/^@dnd-kit\//,
		/^@radix-ui\//,
		/^@base-ui\//,
		/^@tiptap\//,
		"embla-carousel-react",
		"uqr",
		"class-variance-authority",
		"clsx",
		"tailwind-merge",
	];


/**
 * Cross-entry boundary: keep the sibling import in `code-block.tsx` (async
 * Server Component) pointing at the separate `"use client"`
 * `code-block-copy.tsx` island at runtime. Bundled instead, the client hooks
 * (`useState`, `navigator.clipboard`) land in the server file and the RSC
 * boundary collapses.
 *
 * A plugin rather than a `neverBundle` pattern: Rolldown re-renders a
 * relative external against the entry's source folder, so from the barrel
 * (`src/index.ts`) it would emit `./ai/code-block/code-block-copy.js`, a
 * path the flat `dist/` does not have. Returning a fixed id keeps the
 * specifier as written, `./code-block-copy.js`, from every entry. The
 * barrel's own re-export (`./ai/code-block/code-block-copy.js`) maps to the
 * same flat file, as it did under tsup, so the island ships once.
 */
const codeBlockCopyIsland: Rolldown.Plugin = {
	name: "hex:code-block-copy-island",
	resolveId(source) {
		// Any relative path ending in the island, so a future importer from
		// another folder can't inline it into a server entry unnoticed.
		return /^\.{1,2}\/(.*\/)?code-block-copy(\.js)?$/.test(source)
			? { id: "./code-block-copy.js", external: true }
			: null;
	},
};

/** Source file → the flat dist file built from it. */
const builtFiles = new Map(
	Object.entries({ ...entry, ...authAdapter }).map(([name, file]) => [
		path.resolve(import.meta.dirname, file),
		`./${name}.js`,
	]),
);

/**
 * Make `dist/index.js` re-export the per-component files instead of inlining
 * the library. An app then pays only for what it uses, and a component is the
 * same object, with the same React context, from the main entry and from its
 * own path. The file has no directive: each re-exported file carries its own.
 */
const mainEntryReExports: Rolldown.Plugin = {
	name: "hex:main-entry-re-exports",
	async resolveId(source, importer) {
		if (!importer || !source.startsWith(".")) return null;
		const resolved = await this.resolve(source, importer, { skipSelf: true });
		const id = resolved && builtFiles.get(resolved.id);
		return id ? { id, external: true, moduleSideEffects: false } : null;
	},
};

/*
 * Each entry builds self-contained (see `selfContainedEntries`), which is
 * load-bearing for React Server Components: with shared chunks a server-safe
 * entry (Pagination, which only needs `buttonVariants`) would import a chunk
 * that also carries client-only Radix code, and crash at import on the
 * server. Cost: some helper duplication (cn(), cva variants), but each file
 * stays small and gzips dedupe at the consumer's bundler.
 *
 * With one input per build, Rolldown keeps a source file's own `"use client"`
 * at the top of its output, so the directive warning is silenced.
 * `scripts/inject-use-client.mjs` still runs after the build to mark files
 * whose client-ness comes from what they use (the shared heuristic in
 * `_client-patterns.mjs`), as `audit:use-client` expects.
 */
export default defineConfig(
	selfContainedEntries(
		{ ...entry, ...authAdapter },
		{
			platform: "neutral",
			checks: { moduleLevelDirective: false },
			plugins: [codeBlockCopyIsland],
			deps: { neverBundle },
		},
		{
			index: { plugins: [mainEntryReExports] },
			"auth-adapter": { outputOptions: { banner: '"use client";' } },
		},
	),
);
