import * as path from "node:path";
import type { ComponentSchemaDefinition, RegistryFile } from "@hex-core/registry";
import { classifySources } from "../../../components/scripts/_client-patterns.mjs";
import { exampleFile, type HtmlExample } from "./example-file.js";
import { renderExample, type RenderScope } from "./render-example.js";

/** A static HTML item before its schema is derived: the web schema and its markup. */
export interface StaticRender {
	web: ComponentSchemaDefinition;
	examples: HtmlExample[];
}

/** Something the generator left out, with the reason, for the build log. */
export interface Skipped {
	item: string;
	example: string;
	reason: string;
}

/**
 * The web items whose own module is server-safe: the same classifier the
 * `audit:use-client` census uses, so the HTML set can never disagree with
 * the RSC-safe set the docs report.
 *
 * Only a component's entry file counts (`<category>/<slug>/<slug>.tsx`).
 * Helper modules beside it are bundled into the web item, not items of
 * their own.
 * @param componentsSrc - `packages/components/src`
 * @returns Server-safe slugs, sorted
 */
export function serverSafeSlugs(componentsSrc: string): string[] {
	const classes = classifySources(componentsSrc);
	const slugs: string[] = [];
	for (const [rel, kind] of Object.entries(classes)) {
		if (kind !== "server") continue;
		const parts = rel.split(path.sep);
		if (parts.length === 3 && parts[2] === `${parts[1]}.tsx`) slugs.push(parts[1]);
	}
	return slugs.sort();
}

/**
 * Render every example of every server-safe web item to static markup.
 *
 * An example that references data the reader supplies, or that needs a
 * hand port, is skipped and reported; an item left with no example is left
 * out, because an HTML item with nothing to paste is not an item. Any other
 * failure throws, naming the item and example, so a broken example fails
 * the registry build instead of shipping as a hole.
 * @param slugs - The web slugs to render
 * @param webSchemas - Every web schema, by name
 * @param scope - React and the component exports the examples reference
 * @returns The rendered items, and everything that was skipped
 * @throws {Error} When a slug has no web schema or an example fails to render
 */
export async function renderStaticItems(
	slugs: readonly string[],
	webSchemas: ReadonlyMap<string, ComponentSchemaDefinition>,
	scope: RenderScope,
): Promise<{ renders: StaticRender[]; skipped: Skipped[] }> {
	const renders: StaticRender[] = [];
	const skipped: Skipped[] = [];
	for (const slug of slugs) {
		const web = webSchemas.get(slug);
		if (web === undefined) throw new Error(`html: server-safe "${slug}" has no web schema`);
		const examples: HtmlExample[] = [];
		for (const example of web.examples) {
			let result: Awaited<ReturnType<typeof renderExample>>;
			try {
				result = await renderExample(example.code, scope);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				throw new Error(`html: ${slug} example "${example.title}" failed to render: ${message}`, { cause: error });
			}
			if (result.kind !== "ok") {
				skipped.push({ item: slug, example: example.title, reason: result.reason });
				continue;
			}
			examples.push({ title: example.title, description: example.description, html: result.html });
		}
		if (examples.length > 0) renders.push({ web, examples });
	}
	return { renders, skipped };
}

/**
 * Compare what was skipped with the pinned list, both ways.
 * @param skipped - What the generator left out
 * @param expected - The pinned `<slug>/<example title>` keys
 * @throws {Error} When an example was skipped unexpectedly, or a pinned one rendered
 */
export function assertExpectedSkips(skipped: readonly Skipped[], expected: ReadonlySet<string>): void {
	const actual = new Map(skipped.map((s) => [`${s.item}/${s.example}`, s.reason]));
	const problems = [
		...[...actual].filter(([key]) => !expected.has(key)).map(([key, reason]) => `${key} no longer renders: ${reason}`),
		...[...expected].filter((key) => !actual.has(key)).map((key) => `${key} is listed as skipped but was not`),
	];
	if (problems.length === 0) return;
	throw new Error(
		`html: the skipped examples changed. Fix the example, or update packages/html/src/expected-skips.ts:\n  ${problems.join("\n  ")}`,
	);
}

/**
 * The single file a static HTML item ships: every example under its header,
 * so the reader copies the one they need.
 * @param slug - The unprefixed slug, which is also the file name
 * @param examples - The rendered examples
 * @returns The registry file
 */
export function staticFile(slug: string, examples: readonly HtmlExample[]): RegistryFile {
	return { path: `components/hex/${slug}.html`, content: exampleFile(examples), type: "component" };
}
