import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { parseExamples } from "../src/build/example-file.js";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

/**
 * Put an item's examples into the document, all of them, in file order.
 * @param slug - The item's folder name
 * @returns The document body
 */
export function mountMarkup(slug: string): HTMLElement {
	const file = path.join(SRC, slug, `${slug}.html`);
	document.body.innerHTML = parseExamples(fs.readFileSync(file, "utf8"), file)
		.map((e) => e.html)
		.join("\n");
	return document.body;
}

/**
 * Every class on one element, as a set.
 * @param el - The element
 * @returns Its class tokens
 */
export function classesOf(el: Element): Set<string> {
	return new Set(el.getAttribute("class")?.split(/\s+/).filter(Boolean));
}
