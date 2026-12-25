import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { type RegistryItem, registryItemSchema, toPlatformSlug } from "@hex-core/registry";
import ts from "typescript";

const itemsDir = path.resolve(import.meta.dirname, "../../registry/items");
const items = new Map<string, RegistryItem>(
	readdirSync(itemsDir)
		.filter((name) => name.endsWith(".json"))
		.map((name) => {
			const item = registryItemSchema.parse(JSON.parse(readFileSync(path.join(itemsDir, name), "utf8")));
			return [item.name, item];
		}),
);

/**
 * Reduce an import specifier or a dependency entry to its package name.
 * @param value - For example `date-fns/locale` or `@radix-ui/react-slot@^1.2.0`
 * @returns The bare package name
 */
function packageName(value: string): string {
	return /^(@[^/]+\/[^/@]+|[^/@]+)/.exec(value)?.[0] ?? value;
}

/**
 * Collect the packages `hex add` installs for an item, following the items it
 * depends on the way the CLI does.
 * @param name - Item name
 * @param seen - Items already visited
 * @returns Package names
 */
function installedPackages(name: string, seen = new Set<string>()): string[] {
	const item = items.get(name);
	if (!item || seen.has(name)) return [];
	seen.add(name);
	const { npm, peer, heavyPeer = [], internal } = item.dependencies;
	return [
		...[...npm, ...peer].map(packageName),
		...heavyPeer.map((entry) => entry.name),
		...internal.flatMap((dependency) => {
			const slug = path.posix.basename(dependency);
			const platformSlug = toPlatformSlug(slug, item.platform);
			return installedPackages(items.has(platformSlug) ? platformSlug : slug, seen);
		}),
	];
}

test("every npm package an item imports gets installed with it", () => {
	const missing = new Set<string>();
	for (const [name, item] of items) {
		const installed = new Set(["react", "react-dom", ...installedPackages(name)]);
		for (const file of item.files.filter((entry) => /\.[jt]sx?$/.test(entry.path))) {
			for (const { fileName } of ts.preProcessFile(file.content).importedFiles) {
				if (/^(\.|@\/|~\/)/.test(fileName) || isBuiltin(fileName)) continue;
				if (!installed.has(packageName(fileName))) {
					missing.add(`${name}: ${file.path} imports ${packageName(fileName)}`);
				}
			}
		}
	}
	assert.deepEqual([...missing], []);
});
