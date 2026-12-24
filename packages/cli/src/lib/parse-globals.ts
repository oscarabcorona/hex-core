import { type ThemeMode, themeBlocks } from "./theme-css.js";

/**
 * Parse a globals.css produced by `hex theme init` into a typed
 * `{ light, dark }` map of token name → raw value string.
 *
 * The interactive `theme edit -i` flow uses this to render a picker
 * with current values + AA contrast annotations, then hands keys back
 * to the existing `applyTokenOverride` for the actual write. Round-trip
 * with `applyTokenOverride` is the contract: every key returned here
 * must be writable by that function.
 *
 * Both read the blocks through `theme-css.ts`, so the two stay in lockstep. Whitespace inside values is preserved
 * (HSL-triplet values like `"240 50% 50%"` round-trip exactly).
 */

export interface ParsedTokens {
	/** `:root { --key: value; }` declarations, keyed by name without the `--` prefix. */
	light: Record<string, string>;
	/** `.dark { --key: value; }` declarations. Empty record if the file has no `.dark` block. */
	dark: Record<string, string>;
	/** True when the file has a `.dark { ... }` block, false when only `:root` is present. */
	hasDarkBlock: boolean;
}

/**
 * Extract token declarations from a globals.css string.
 *
 * @param css - The raw CSS content.
 * @returns Token records for the light (`:root`) and dark (`.dark`) blocks.
 */
export function parseGlobalsCss(css: string): ParsedTokens {
	const light = extractBlockTokens(css, "light");
	const darkRaw = extractBlockTokens(css, "dark");
	// The ramp is declared in `:root` for both modes, so light is the lookup
	// table either way.
	return {
		light: resolveReferences(light, light),
		dark: resolveReferences(darkRaw, light),
		hasDarkBlock: themeBlocks(css, "dark").length > 0,
	};
}

/** Matches a declaration whose whole value is a single `var()` reference. */
const VAR_REFERENCE = /^var\(\s*--([a-zA-Z0-9-]+)\s*\)$/;

/**
 * Follow `var()` indirection so every token resolves to a literal.
 *
 * A palette-backed theme writes `--primary: var(--slate-900)` and puts the
 * triplet on the ramp entry. Callers here — the `theme edit -i` picker —
 * do contrast math on these values, so they need the colour, not a pointer
 * to it. Chains are followed to a fixed depth; a value that never bottoms
 * out (a typo, or a reference to a variable the file doesn't declare) is
 * returned as-is rather than throwing, because the picker showing a raw
 * `var(...)` is a far better failure than the command refusing to run.
 * @param tokens - Declarations from one block
 * @param ramp - Where referenced entries are declared
 * @returns The same keys, with references resolved to literals
 */
function resolveReferences(
	tokens: Record<string, string>,
	ramp: Record<string, string>,
): Record<string, string> {
	const MAX_DEPTH = 8;
	const resolved: Record<string, string> = {};

	for (const [key, value] of Object.entries(tokens)) {
		let current = value;
		for (let depth = 0; depth < MAX_DEPTH; depth++) {
			const reference = VAR_REFERENCE.exec(current);
			if (!reference) break;
			const next = ramp[reference[1]];
			if (next === undefined) break;
			current = next;
		}
		resolved[key] = current;
	}

	return resolved;
}

/**
 * Pull `--key: value;` lines out of the blocks of one mode. The first block
 * to declare a token wins, the one an edit changes. Returns an empty record when there is no block;
 * `hasDarkBlock` tells "missing" from "empty".
 */
function extractBlockTokens(css: string, mode: ThemeMode): Record<string, string> {
	const tokens: Record<string, string> = {};
	for (const body of themeBlocks(css, mode).reverse()) {
		// Token names allow letters, digits and dashes. Values run up to the `;`.
		for (const [, key, value] of body.matchAll(/--([a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) {
			if (key && value !== undefined) tokens[key] = value.trim();
		}
	}
	return tokens;
}
