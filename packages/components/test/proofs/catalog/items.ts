import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as components from "@hex-core/components";
import * as motion from "@hex-core/motion";
import * as timeline from "@hex-core/motion/timeline";
import * as React from "react";
import ts from "typescript";
import { TransitionSubject, EXTRA } from "./extra.demo.js";
import { jsxDEV } from "./jsx-dev-runtime.js";

const REPO = path.resolve(import.meta.dirname, "../../../../..");

/** Every public export an example or a demo can use. */
export const PUBLIC: Readonly<Record<string, unknown>> = { ...components, ...motion, ...timeline, TransitionSubject };

/** The parts of a registry item read here. */
export interface Item {
	/** Catalog name. */
	name: string;
	/** `html`, `native`, or absent for web. */
	platform?: string;
	/** Documented examples. */
	examples?: { title: string; code: string }[];
}

/**
 * Read the catalog.
 * @returns Every item, by name
 */
export function readCatalog(): Item[] {
	const dir = path.join(REPO, "registry/items");
	return readdirSync(dir)
		.sort()
		.map((file): Item => JSON.parse(readFileSync(path.join(dir, file), "utf8")));
}

const DEMOS = {
	...import.meta.glob<Record<string, unknown>>("../../../src/**/*.demo.tsx"),
	...import.meta.glob<Record<string, unknown>>("../../../../motion/src/**/*.demo.tsx"),
};

/**
 * Whether a value can be rendered as a component without props.
 * @param value - An export
 * @returns True for a function
 */
function isComponent(value: unknown): value is React.ComponentType {
	return typeof value === "function";
}

/**
 * Turn an example from the docs into a component.
 * @param code - The example as documented
 * @returns A component that renders it
 */
export function compileExample(code: string): React.ComponentType {
	const body = code
		.replace(/^\s*import\s[^;]*;\s*$/gm, "")
		.replace(/^export default /gm, "")
		.trim();
	const start = body.search(/^[<{]/m);
	const declared = /^(?:export )?function ([A-Z]\w*)/m.exec(body)?.[1];
	const source = declared
		? `${body}\nreturn ${declared};`
		: `return function Example() { ${body.slice(0, Math.max(0, start))}\nreturn <>${body.slice(Math.max(0, start))}</>; };`;
	const { outputText } = ts.transpileModule(`const make = function () {${source}};`, {
		compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "h", target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
	});
	// Each `h(` call is one site. Number them, so only the first use of a component is changed.
	let site = 0;
	const numbered = outputText.replace(/\bh\(/g, () => `h(${site++}, `);
	const h = (line: number, type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) => {
		const { key, ...rest } = props ?? {};
		const all = children.length === 0 ? rest : { ...rest, children: children.length === 1 ? children[0] : children };
		return jsxDEV(type, all, key, children.length > 1, { fileName: "example.demo.tsx", lineNumber: line, columnNumber: 0 }, undefined);
	};
	const scope = Object.entries({ ...React, ...PUBLIC, React, h }).filter(([name]) => name !== "default" && !name.includes("."));
	const make: unknown = new Function(...scope.map(([name]) => name), `${numbered}\nreturn make;`)(...scope.map(([, value]) => value));
	const made: unknown = typeof make === "function" ? make() : null;
	if (!isComponent(made)) throw new Error("The example is not a component");
	return made;
}

/**
 * Find what can stand for an item: its demo, then a stand-in written for the proofs, then each documented example.
 * @param item - The catalog item
 * @returns Components without props, the most realistic first
 */
export async function subjectsOf(item: Item): Promise<React.ComponentType[]> {
	const subjects: React.ComponentType[] = [];
	const load = Object.entries(DEMOS).find(([file]) => file.endsWith(`/${item.name}.demo.tsx`))?.[1];
	if (load) {
		const demo = Object.entries(await load()).find(([name, value]) => name.endsWith("Demo") && isComponent(value))?.[1];
		if (isComponent(demo)) subjects.push(demo);
	}
	const extra = EXTRA[item.name];
	if (extra) subjects.push(extra);
	for (const { code } of item.examples ?? []) {
		try {
			subjects.push(compileExample(code));
		} catch {
			// Some examples are only a fragment, or use data the reader has.
		}
	}
	return subjects;
}
