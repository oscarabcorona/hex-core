import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
	deriveHtmlSchema,
	toHtmlSlug,
	type ComponentSchemaDefinition,
	type HtmlSchemaOverrides,
	type RegistryFile,
} from "@hex-core/registry";
import { EXPECTED_SKIPS } from "../expected-skips.js";
import { STATIC_OVERRIDES } from "../static-overrides.js";
import type { HtmlExample } from "./example-file.js";
import { loadPorts } from "./ports.js";
import { formatHtml, type RenderScope } from "./render-example.js";
import { assertExpectedSkips, renderStaticItems, serverSafeSlugs, staticFile, type Skipped } from "./static-items.js";

/** `packages/html/src`, where the hand-ported items live. */
const SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** One HTML registry item: its derived schema and the files `hex add` copies. */
export interface HtmlItem {
	schema: ComponentSchemaDefinition;
	files: RegistryFile[];
}

/** The prose an item replaces; examples and relations are filled in by {@link collectHtmlItems}. */
type Prose = Pick<HtmlSchemaOverrides, "description"> & {
	ai?: Omit<HtmlSchemaOverrides["ai"], "relatedComponents" | "antiPatterns">;
};

/**
 * Load the component exports the examples use, from source.
 *
 * Source rather than `dist`, because the schemas and the server-safe census
 * are read from source too: rendering a stale build would pair new examples
 * with old classes.
 * @param componentsSrc - `packages/components/src`
 * @returns Every public export, by name
 */
async function loadComponentScope(componentsSrc: string): Promise<RenderScope> {
	const mod: unknown = await import(pathToFileURL(path.join(componentsSrc, "index.ts")).href);
	if (typeof mod !== "object" || mod === null) throw new Error("html: packages/components/src/index.ts exports nothing");
	return { ...mod };
}

/** An item before its schema is derived. */
interface Pending {
	web: ComponentSchemaDefinition;
	examples: HtmlExample[];
	prose: Prose;
	files: RegistryFile[];
}

/**
 * Build every HTML item in the catalog: the hand-ported interactive items
 * in `packages/html/src/<slug>/`, and a static item rendered from the web
 * examples of each server-safe component.
 *
 * Related components are kept only where an HTML sibling exists, so no HTML
 * item points an agent at a React-only one.
 * @param webSchemas - Every web schema the registry build loaded, by name
 * @param componentsSrc - `packages/components/src`, for the server-safe census
 * @returns The items, sorted by name, and what was skipped and why
 * @throws {Error} When a port has no web schema, a slug is both ported and
 *   static, or the skipped examples differ from `expected-skips.ts`
 */
export async function collectHtmlItems(
	webSchemas: ReadonlyMap<string, ComponentSchemaDefinition>,
	componentsSrc: string,
): Promise<{ items: HtmlItem[]; skipped: Skipped[] }> {
	const pending: Pending[] = [];

	for (const { slug, port, examples, files } of await loadPorts(SRC_DIR)) {
		const web = webSchemas.get(slug);
		if (web === undefined) throw new Error(`html: port "${slug}" has no web schema of that name`);
		pending.push({ web, examples, prose: { description: port.description, ai: port.ai }, files });
	}

	const ported = new Set(pending.map((p) => p.web.name));
	const staticSlugs = serverSafeSlugs(componentsSrc);
	const both = staticSlugs.filter((slug) => ported.has(slug));
	if (both.length > 0) throw new Error(`html: ${both.join(", ")} is both hand-ported and generated`);

	const { renders, skipped } = await renderStaticItems(staticSlugs, webSchemas, await loadComponentScope(componentsSrc));
	assertExpectedSkips(skipped, EXPECTED_SKIPS);
	for (const { web, examples: rendered } of renders) {
		const slug = web.name;
		const override = STATIC_OVERRIDES[slug] ?? {};
		const { rewrite } = override;
		const examples =
			rewrite === undefined
				? rendered
				: await Promise.all(rendered.map(async (e) => ({ ...e, html: await formatHtml(rewrite(e.html)) })));
		const files = [staticFile(slug, examples)];
		// A generated item can still carry a script for the one control in it.
		const script = path.join(SRC_DIR, slug, `${slug}.js`);
		if (fs.existsSync(script)) {
			files.push({ path: `components/hex/${slug}.js`, content: fs.readFileSync(script, "utf8"), type: "component" });
		}
		pending.push({ web, examples, prose: { description: override.description, ai: override.ai }, files });
	}

	const names = new Set(pending.map((p) => toHtmlSlug(p.web.name)));
	const exists = (name: string): boolean => names.has(name);

	const items = pending.map(({ web, examples, prose, files }): HtmlItem => {
		const schema = deriveHtmlSchema(
			web,
			{
				description: prose.description,
				examples: examples.map((e) => ({ title: e.title, description: e.description, code: e.html })),
				ai: { ...prose.ai, relatedComponents: web.ai.relatedComponents.map(toHtmlSlug).filter(exists) },
			},
			exists,
		);
		return { schema, files };
	});
	// Code-point order, not locale order, so the emitted index is the same on every machine.
	items.sort((a, b) => (a.schema.name < b.schema.name ? -1 : a.schema.name > b.schema.name ? 1 : 0));
	return { items, skipped };
}

export type { Skipped } from "./static-items.js";
