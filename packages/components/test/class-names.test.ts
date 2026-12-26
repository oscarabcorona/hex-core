import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const src = path.resolve(import.meta.dirname, "../src");
const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
	(file) => /\.tsx?$/.test(file) && !/\.(?:test|schema|demo)\.tsx?$/.test(file),
);

/** Every class matching a pattern, with the file it is in. */
function uses(pattern: RegExp): string[] {
	return files.flatMap((file) =>
		[...readFileSync(path.join(src, file), "utf8").matchAll(pattern)].map((match) => `${file}: ${match[0].trim()}`),
	);
}

// Forced colors drops shadows, so a ring alone leaves keyboard focus invisible.
// `outline-hidden` keeps an outline there; Tailwind 4's `outline-none` doesn't.
it("no component removes the focus outline in forced colors", () => {
	expect(uses(/\bfocus(?:-visible|-within)?:outline-none\b/g)).toEqual([]);
});

// `hex init` supports Tailwind 3, which drops these without a warning.
it.each([
	["a data variant without brackets", /[\s"'`:](?:group-|has-|peer-)?data-(?!\[)[a-z-]+(?:\/[\w-]+)?:(?=[a-z[!*-])/g],
	["aria-invalid without brackets", /\baria-invalid:(?=[a-z[!-])/g],
	["a not-* or ** variant", /[\s"'`:](?:(?:group-|peer-)?not-(?:\[[^\]\s]+\]|[a-z-]+(?:\[[^\]\s]+\])?)|\*\*):(?=[a-z[!-])/g],
	["a trailing important mark", /[\s"'`:](?:[a-z][a-z-]*-(?:[\w./%-]+|\[[^\]\s"'`]+\])|flex|grid|block|inline|hidden|absolute|relative|fixed|sticky|static|border|rounded|shadow|ring|truncate|underline|italic|uppercase)!(?=[\s"'`])/g],
	["a variable in delay-* or ease-*", /[\s"'`:](?:delay|ease)-\[var\(/g],
	["a color opacity that is not a multiple of 5", /[\s"'`:-](?:bg|text|border|ring|fill|stroke|from|via|to|shadow|outline|divide)-[a-z][a-z-]*\/(?!\d*[05](?!\d))\d+(?=[\s"'`])(?<!text-(?:xs|sm|base|lg|xl)\/\d+)/g],
	["outline-solid", /[\s"'`:]outline-solid\b/g],
])("no class uses %s", (_, pattern) => {
	expect(uses(pattern)).toEqual([]);
});

/** Every double-quoted string that matches `moves` but not `still`, with the file it is in. */
function moving(moves: RegExp, still: RegExp): string[] {
	return uses(/"[^"\n]*"/g).filter((entry) => moves.test(entry) && !still.test(entry));
}

// `animate-none` alone loses to `data-[state=open]:animate-in`, which is more specific.
it("popups, chevrons and spinners hold still under reduced motion", () => {
	expect(moving(/\bdata-\[[^\s"]*\]:animate-/, /motion-reduce:!animate-none/)).toEqual([]);
	expect(moving(/["\s]transition-(?:transform|\[[^\s"]*width)/, /motion-reduce:transition-none/)).toEqual([]);
	expect(moving(/"[^"]*\btransition\b[^"]*rotate-\d+[^"]*"/, /motion-reduce:transition-none/)).toEqual([]);
	expect(moving(/["\s]animate-(?:spin|bounce|ping)\b[^"]*"/, /motion-reduce:(?:animate-none|hidden)|"animate-spin"/)).toEqual([]);
});
