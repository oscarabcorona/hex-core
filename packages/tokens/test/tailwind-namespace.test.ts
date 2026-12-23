/**
 * Tailwind v4 namespace guard.
 *
 * `generateThemeCssV4` writes every non-colour token into an unlayered
 * `:root` block. Tailwind v4 reads its own theme from `@theme`, which lands
 * in `@layer theme`, and an unlayered declaration always beats a layered
 * one — so a hex token whose key matches a Tailwind theme key silently
 * overrides the matching utility for every consumer. That is how
 * `--container-md: 40rem` once turned `max-w-md` into 40rem (Tailwind's is
 * 28rem) in every `hex init` project.
 *
 * This test diffs the emitted `:root` / `.dark` declarations against
 * Tailwind's shipped `theme.css`: a hex key may reuse a Tailwind key only
 * when the value is identical (the `--text-*` scale today). Everything else
 * must live in its own namespace (`--container-prose-*`, `--space-*`, …).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Theme } from "@hex-core/registry";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { defaultTheme, emberTheme, generateGlobalsCss, midnightTheme } from "../src/index.js";

const require = createRequire(import.meta.url);

/**
 * Every theme emits well over this many raw variables (colours alone are
 * ~30). A count below it means the selector match stopped seeing the
 * `:root` / `.dark` blocks — which would otherwise turn this guard into a
 * silent no-op.
 */
const MIN_EMITTED_VARS = 30;

const allThemes: Array<[string, Theme]> = [
	["default", defaultTheme],
	["midnight", midnightTheme],
	["ember", emberTheme],
];

interface EmittedVar {
	selector: string;
	prop: string;
	value: string;
}

/**
 * Tailwind's default theme, key → value, from every `@theme` block that is
 * emitted as real CSS variables. `@theme … reference` blocks are skipped:
 * they exist for utility generation only and never reach the cascade (that
 * is where the deprecated bare `--radius` lives).
 * @returns Map of custom-property name to its Tailwind default value
 */
function tailwindThemeVars(): Map<string, string> {
	const css = readFileSync(require.resolve("tailwindcss/theme.css"), "utf8");
	const vars = new Map<string, string>();
	postcss.parse(css).walkAtRules("theme", (atRule) => {
		if (/\breference\b/.test(atRule.params)) return;
		atRule.walkDecls((decl) => {
			if (decl.prop.startsWith("--")) vars.set(decl.prop, decl.value);
		});
	});
	return vars;
}

/**
 * Every custom property hex emits into the unlayered `:root` and `.dark`
 * blocks — the declarations that outrank Tailwind's layered theme.
 * @param css - Output of `generateGlobalsCss(theme, { target: "v4" })`
 * @returns The emitted variables with the selector they were declared under
 */
function emittedVars(css: string): EmittedVar[] {
	const out: EmittedVar[] = [];
	postcss.parse(css).walkRules((rule) => {
		// `selectors` splits a list selector, so a future `:root, :host` block
		// still counts.
		if (!rule.selectors.some((s) => s === ":root" || s === ".dark")) return;
		rule.walkDecls((decl) => {
			if (decl.prop.startsWith("--")) {
				out.push({ selector: rule.selector, prop: decl.prop, value: decl.value });
			}
		});
	});
	return out;
}

describe("hex tokens never override a Tailwind v4 theme key", () => {
	const tailwind = tailwindThemeVars();

	it("reads Tailwind's shipped theme", () => {
		expect(tailwind.get("--container-md")).toBe("28rem");
		expect(tailwind.has("--radius")).toBe(false);
	});

	it.each(allThemes)("theme %s emits no conflicting value", (_name, theme) => {
		const emitted = emittedVars(generateGlobalsCss(theme, { target: "v4" }));
		expect(emitted.length).toBeGreaterThan(MIN_EMITTED_VARS);
		const collisions = emitted
			.filter(({ prop, value }) => tailwind.has(prop) && tailwind.get(prop) !== value)
			.map(
				({ selector, prop, value }) =>
					`${selector} { ${prop}: ${value} } shadows Tailwind's ${tailwind.get(prop)}`,
			);
		expect(collisions).toEqual([]);
	});

	it("keeps the prose widths in their own namespace", () => {
		const props = new Set(
			emittedVars(generateGlobalsCss(defaultTheme, { target: "v4" })).map((v) => v.prop),
		);
		for (const size of ["sm", "md", "lg", "xl"]) {
			expect(props.has(`--container-prose-${size}`)).toBe(true);
			expect(props.has(`--container-${size}`)).toBe(false);
		}
	});
});
