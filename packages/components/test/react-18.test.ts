import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const src = path.resolve(import.meta.dirname, "../src");
const dist = path.resolve(import.meta.dirname, "../dist");

/** What React 19 added. Importing one of these stops the file from loading on React 18. */
const REACT_19_ONLY = new Set([
	"Activity",
	"ViewTransition",
	"cache",
	"cacheSignal",
	"captureOwnerStack",
	"use",
	"useActionState",
	"useEffectEvent",
	"useFormState",
	"useFormStatus",
	"useOptimistic",
	"preconnect",
	"prefetchDNS",
	"preinit",
	"preinitModule",
	"preload",
	"preloadModule",
	"requestFormReset",
]);

// The main entry loads every file, so one such import breaks all of it.
it("no built file imports something React 18 lacks", () => {
	const offenders: string[] = [];
	for (const file of readdirSync(dist).filter((name) => name.endsWith(".js") && name !== "schemas.js")) {
		const code = readFileSync(path.join(dist, file), "utf8");
		for (const [, names] of code.matchAll(/import\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["']react(?:-dom)?["']/g)) {
			for (const name of names.split(",").map((part) => part.trim().split(/\s+as\s+/)[0])) {
				if (REACT_19_ONLY.has(name)) offenders.push(`${file}: ${name}`);
			}
		}
		for (const [, name] of code.matchAll(/\bReact(?:DOM)?\d*\.(\w+)/g)) {
			if (REACT_19_ONLY.has(name)) offenders.push(`${file}: React.${name}`);
		}
	}
	expect(offenders).toEqual([]);
});

// React 18 never passes a plain `ref` prop on, and the docs and MCP read the schema.
it("every component with a plain ref prop says in its schema that it needs React 19", () => {
	const missing = readdirSync(src, { recursive: true, encoding: "utf8" })
		.filter((file) => file.endsWith(".tsx") && !/\.(?:test|demo)\.tsx$/.test(file))
		.filter((file) => /^\s*ref\?: React\.Ref</m.test(readFileSync(path.join(src, file), "utf8")))
		.map((file) => path.join(src, file.replace(/\.tsx$/, ".schema.ts")))
		.filter((schema) => existsSync(schema))
		.filter((schema) => !/name: "ref",[^}]*Needs React 19\./.test(readFileSync(schema, "utf8")));
	expect(missing).toEqual([]);
});
