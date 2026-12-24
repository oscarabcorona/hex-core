import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
	DEFAULT_ALIASES,
	generateGlobalsCss,
	getTheme,
	loadGraph,
	requiresClosure,
	renderRegistrySource,
	themeToTailwindConfig,
} from "@hex-core/payload";
import { TOOL } from "../tool-names.js";
import { loadItem } from "./_shared.js";

/** `lib/utils.ts` for a project that asked for no component with source files. */
const CN_UTILITY = `import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}
`;

/**
 * Register the `scaffold-project` tool.
 * @param server - The MCP server to register against
 */
export function register(server: McpServer): void {

	// ─── Tool 6: scaffold_project ───

	server.registerTool(
		TOOL.SCAFFOLD_PROJECT,
		{
			description:
				"Generate a complete file tree to set up Hex Core in a project. Returns the config file, globals.css with theme tokens, tailwind config extension, utility functions, and the requested components with everything they import. Names that are unknown or React Native only are listed in `skipped`.",
			inputSchema: z
				.object({
					components: z.array(z.string()).describe("Component names to include"),
					theme: z.string().optional().default("default").describe("Theme name"),
				})
				.strict(),
		},
		async ({ components, theme: themeName }) => {
			const theme = getTheme(themeName);
			if (!theme) {
				return {
					content: [
						{
							type: "text" as const,
							text: `Theme "${themeName}" not found.`,
						},
					],
				};
			}

			const files: Array<{ path: string; content: string }> = [];

			// 1. globals.css with theme
			files.push({
				path: "app/globals.css",
				content: generateGlobalsCss(theme),
			});

			// 2. Tailwind config extension
			const twConfig = themeToTailwindConfig(theme);
			files.push({
				path: "tailwind.config.ts (extend section)",
				content: JSON.stringify({ theme: { extend: twConfig } }, null, 2),
			});

			// 3. The requested components plus everything they import. Unknown
			// and React Native names are reported, never dropped in silence.
			const skipped: Array<{ name: string; reason: string }> = [];
			const wanted: string[] = [];
			for (const name of new Set(components)) {
				const item = loadItem(name);
				if (!item) {
					skipped.push({ name, reason: "Not in the catalog. Use search_components for valid names." });
				} else if (item.platform === "native") {
					skipped.push({
						name,
						reason: `React Native only, this is a web project. Use \`npx @hex-core/cli@latest add ${name}\` in an Expo app.`,
					});
				} else {
					wanted.push(name);
				}
			}

			// Keyed by path: items share lib files, and `table` can be both
			// requested and a dependency of `data-table`.
			const sources = new Map<string, string>();
			const npmDeps = new Map([
				["clsx", "clsx"],
				["tailwind-merge", "tailwind-merge"],
			]);
			for (const slug of requiresClosure(loadGraph(), wanted)) {
				const item = loadItem(slug);
				if (!item) continue;
				for (const file of item.files) {
					// The stylesheet and config returned here are for Tailwind 3.
					if (!sources.has(file.path)) sources.set(file.path, renderRegistrySource(file.content, DEFAULT_ALIASES, "v3"));
				}
				const peers = item.dependencies.heavyPeer ?? [];
				for (const spec of [...(item.dependencies.npm ?? []), ...peers.map((p) => `${p.name}@${p.version}`)]) {
					const name = spec.replace(/(?<=.)@.*$/, "");
					if (!npmDeps.has(name)) npmDeps.set(name, spec);
				}
			}

			// Items bring their own `lib/utils.ts`, which exports more than `cn`.
			if (!sources.has("lib/utils.ts")) sources.set("lib/utils.ts", CN_UTILITY);
			for (const [path, content] of sources) files.push({ path, content });

			const npmDependencies = [...npmDeps.values()].sort();
			const result = {
				files,
				skipped,
				npmDependencies,
				// Quoted when a version range has characters the shell would read.
				installCommand: `pnpm add ${npmDependencies.map((d) => (/^[\w@/.-]+$/.test(d) ? d : `"${d}"`)).join(" ")}`,
			};

			return {
				content: [
					{
						type: "text" as const,
						text: JSON.stringify(result, null, 2),
					},
				],
			};
		},
	);
}
