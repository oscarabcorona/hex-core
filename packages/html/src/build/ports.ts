import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import type { RegistryFile } from "@hex-core/registry";
import type { HtmlPort } from "./port.js";
import { exampleFile, type HtmlExample, parseExamples } from "./example-file.js";
import { findReactLeaks, formatHtml } from "./render-example.js";

/** A hand-ported item as read from its folder. */
export interface LoadedPort {
	/** The folder name: the web slug the port derives from. */
	slug: string;
	port: HtmlPort;
	examples: HtmlExample[];
	files: RegistryFile[];
}

/**
 * Whether a value has the shape of an {@link HtmlPort}.
 * @param value - A module's `port` export
 * @returns True when it carries the required `ai` prose
 */
function isPort(value: unknown): value is HtmlPort {
	if (typeof value !== "object" || value === null || !("ai" in value)) return false;
	const { ai } = value;
	return (
		typeof ai === "object" &&
		ai !== null &&
		"commonMistakes" in ai &&
		Array.isArray(ai.commonMistakes) &&
		"accessibilityNotes" in ai &&
		typeof ai.accessibilityNotes === "string"
	);
}

/**
 * Load every hand-ported item under `srcDir`: each folder holding a
 * `<slug>.port.ts` and a `<slug>.html`, plus an optional `<slug>.js`.
 *
 * The markup is checked for React leaks and formatted, so the installed file
 * is the same however the source was written.
 * @param srcDir - `packages/html/src`
 * @returns The ports, sorted by slug
 * @throws {Error} When a port folder is incomplete or its markup leaks React
 */
export async function loadPorts(srcDir: string): Promise<LoadedPort[]> {
	const ports: LoadedPort[] = [];
	const dirs = fs
		.readdirSync(srcDir, { withFileTypes: true })
		.filter((d) => d.isDirectory() && fs.existsSync(path.join(srcDir, d.name, `${d.name}.port.ts`)))
		.map((d) => d.name)
		.sort();
	for (const slug of dirs) {
		const dir = path.join(srcDir, slug);
		const htmlPath = path.join(dir, `${slug}.html`);
		if (!fs.existsSync(htmlPath)) throw new Error(`html: ${slug} has a port but no ${slug}.html`);

		const mod: unknown = await import(pathToFileURL(path.join(dir, `${slug}.port.ts`)).href);
		const port = typeof mod === "object" && mod !== null && "port" in mod ? mod.port : undefined;
		if (!isPort(port)) throw new Error(`html: ${slug}.port.ts does not export a valid \`port\``);

		const examples: HtmlExample[] = [];
		for (const example of parseExamples(fs.readFileSync(htmlPath, "utf8"), htmlPath)) {
			const leaks = findReactLeaks(example.html);
			if (leaks.length > 0) throw new Error(`html: ${slug} "${example.title}" contains ${leaks.join(", ")}`);
			examples.push({ ...example, html: await formatHtml(example.html) });
		}

		const files: RegistryFile[] = [
			{ path: `components/hex/${slug}.html`, content: exampleFile(examples), type: "component" },
		];
		const jsPath = path.join(dir, `${slug}.js`);
		if (fs.existsSync(jsPath)) {
			files.push({ path: `components/hex/${slug}.js`, content: fs.readFileSync(jsPath, "utf8"), type: "component" });
		}
		ports.push({ slug, port, examples, files });
	}
	return ports;
}
