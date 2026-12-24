import { describe, expect, it } from "vitest";
import { contrastRatio, themes } from "../src/index.js";

/** Text needs 4.5:1; focus rings only have to be visible, 3:1; borders far less. */
const PAIRS: Array<[bg: string, fg: string, min: number]> = [
	["background", "foreground", 4.5],
	["card", "card-foreground", 4.5],
	["popover", "popover-foreground", 4.5],
	["primary", "primary-foreground", 4.5],
	["secondary", "secondary-foreground", 4.5],
	["muted", "muted-foreground", 4.5],
	["accent", "accent-foreground", 4.5],
	["destructive", "destructive-foreground", 4.5],
	["background", "muted-foreground", 4.5],
	["card", "muted-foreground", 4.5],
	["background", "destructive", 4.5],
	["card", "destructive", 4.5],
	// Link buttons and `text-primary`.
	["background", "primary", 4.5],
	["background", "ring", 3],
	// Hairlines are quiet, but must not melt into the surface.
	["background", "border", 1.18],
	["card", "border", 1.18],
	["background", "input", 1.18],
	["card", "input", 1.18],
];

describe("WCAG contrast of the first-party themes", () => {
	for (const theme of Object.values(themes)) {
		for (const mode of ["light", "dark"] as const) {
			it.each(PAIRS)(`${theme.name} ${mode}: %s / %s is at least %d:1`, (bgKey, fgKey, min) => {
				const bg = theme.tokens[mode][bgKey];
				const fg = theme.tokens[mode][fgKey];
				if (!bg || !fg) throw new Error(`Missing ${bgKey}/${fgKey}`);
				expect(contrastRatio(fg.value, bg.value)).toBeGreaterThanOrEqual(min);
			});
		}
	}
});
