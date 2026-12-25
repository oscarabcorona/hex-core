// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { appendFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { record } from "../record.js";
import { readCatalog } from "./items.js";
import { exploreItem, inspectStates, startTestClock, stopTestClock } from "./prove-states.js";
import { hidePopovers, installTopLayer } from "./top-layer.js";

/** The scripts the HTML items ship, and what each one exports. */
const SCRIPTS = import.meta.glob<{ init: (root?: ParentNode) => void }>("../../../../html/src/*/*.js");

const SOURCE = path.resolve(import.meta.dirname, "../../../../html/src");

/** The parts of an HTML item read here. */
interface HtmlItem {
	/** Catalog name, such as `html-tabs`. */
	name: string;
	/** What installing it copies. */
	files: { path: string; content: string }[];
}

/**
 * Tell the shipped files apart from other registry data.
 * @param item - A catalog item
 * @returns True when it has files
 */
function isHtmlItem(item: object): item is HtmlItem {
	return "files" in item && Array.isArray(item.files);
}

describe("html: the shipped files obey the universal laws after every sequence of actions", () => {
	beforeAll(installTopLayer);

	const only = process.env.PROOF_ONLY?.split(",");
	it.each(readCatalog().filter(({ name, platform }) => platform === "html" && (!only || only.includes(name))))("$name", async (item) => {
		if (!isHtmlItem(item)) throw new Error("This item ships no files");
		const markup = item.files.filter(({ path: file }) => file.endsWith(".html")).map(({ content }) => content).join("\n");
		const inits: (() => void)[] = [];
		for (const { path: file, content } of item.files.filter(({ path: name }) => name.endsWith(".js"))) {
			const name = path.basename(file, ".js");
			// The script that runs here has to be the one that is installed.
			expect(readFileSync(path.join(SOURCE, name, `${name}.js`), "utf8").trim()).toBe(content.trim());
			const load = SCRIPTS[`../../../../html/src/${name}/${name}.js`];
			if (!load) throw new Error(`No script at ${name}`);
			const { init } = await load();
			inits.push(() => init());
		}
		startTestClock();
		let found: Awaited<ReturnType<typeof exploreItem>>;
		try {
			found = await exploreItem({
				plain: true,
				mount: () => {
					const container = document.createElement("div");
					container.innerHTML = markup;
					document.body.append(container);
					hidePopovers();
					for (const init of inits) init();
					return container;
				},
				scope: (container) => new Set(container.querySelectorAll("*")),
			});
		} finally {
			stopTestClock();
		}
		const broken = [...found.broken, ...(await inspectStates(found.pages))];
		const { states, steps, complete, depth, tried, total } = found;
		if (process.env.PROOF_FAULTS) appendFileSync(process.env.PROOF_FAULTS, `${JSON.stringify({ item: item.name, states, steps, complete, depth: complete ? null : depth, tried, total, broken })}\n`);
		expect(broken).toEqual([]);
		record({ component: item.name, kind: "states", cases: steps, states, ...(complete ? {} : { depth }), tried, total });
	}, 300_000);
});
