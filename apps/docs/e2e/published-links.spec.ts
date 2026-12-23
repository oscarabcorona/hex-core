import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Every docs link we publish must open a page this app serves. The READMEs,
 * the skills and the CLI once pointed at a domain that served another app, so
 * `npx shadcn add @hex/button` and `/native` returned 404 with nothing failing
 * here.
 */
const REPO_ROOT = resolve(__dirname, "../../..");
const DOCS_LINK = /https:\/\/docs\.hex-core\.dev[^\s)"'`<>\]]*/g;

/**
 * Files outside this app that send readers to the docs site.
 * @returns Absolute paths
 */
function publishedFiles(): string[] {
	const under = (dir: string, file: string): string[] =>
		readdirSync(join(REPO_ROOT, dir)).map((name) => join(REPO_ROOT, dir, name, file));
	return [
		join(REPO_ROOT, "README.md"),
		join(REPO_ROOT, "packages/cli/src/commands/init.ts"),
		...under("packages", "README.md"),
		...under("skills", "SKILL.md"),
	].filter((path) => existsSync(path));
}

/**
 * Unique paths those files link to, with the shadcn `{name}` placeholder
 * filled in.
 * @returns Paths relative to the site root
 */
function publishedPaths(): string[] {
	const links = publishedFiles().flatMap(
		(path) => readFileSync(path, "utf8").match(DOCS_LINK) ?? [],
	);
	return [...new Set(links.map((link) => new URL(link.replace("{name}", "button")).pathname))];
}

test("every published docs link resolves", async ({ request }) => {
	const paths = publishedPaths();
	expect(paths).toEqual(
		expect.arrayContaining(["/docs/mcp", "/native", "/r/button.json", "/registry.json"]),
	);
	const statuses = await Promise.all(
		paths.map(async (path) => ({ path, status: (await request.get(path)).status() })),
	);
	expect(statuses.filter(({ status }) => status !== 200)).toEqual([]);
});
