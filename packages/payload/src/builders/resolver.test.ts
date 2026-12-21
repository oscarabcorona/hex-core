/**
 * Resolver regression assertions. Runs as a standalone node script via
 * `pnpm -F \@hex-core/payload test:resolver`. Lightweight — no test runner
 * dependency — because the resolver is a pure function and a broken
 * scoring rule should fail loudly in a single file.
 *
 * Add a new case by appending to `CASES`. Each case fixes the expected
 * ranking for a brief; any future scoring change must either re-justify
 * the brief or update the case deliberately.
 *
 * All output (success AND failure) writes to stderr. Exit code is the
 * machine-readable contract: 0 = pass, 1 = fail. Stdout is left empty
 * so piping this into another command stays clean.
 */
import { resolveSpec } from "./resolver.js";

interface Case {
	name: string;
	brief: string;
	expect: {
		topRecipe?: string | null; // null means "no recipe should win"
		maxRecipeScore?: number; // cap on the top recipe score (for "no good match" cases)
		topComponent?: string;
		/** Every slug here must be in the component shortlist, in any order. */
		includes?: string[];
		/** None of these may be in the component shortlist. */
		excludes?: string[];
	};
	platform?: "web" | "native";
}

const CASES: Case[] = [
	// Used to test that "kanban board with drag and drop columns" did NOT
	// substring-match `command-palette` (where "and" matched "command" and
	// "board" matched "keyboard"). Word-boundary scoring fixed that.
	// As of the dnd/kanban sprint, a real `kanban-board` recipe exists and
	// IS the correct top match for this brief — so the assertion flips to
	// "matches kanban-board specifically, not command-palette."
	{
		name: "kanban brief resolves to kanban-board (and not command-palette)",
		brief: "kanban board with drag and drop columns",
		expect: { topRecipe: "kanban-board" },
	},
	{
		name: "settings brief resolves to settings-page",
		brief: "build me a settings page with notifications toggle",
		expect: { topRecipe: "settings-page" },
	},
	{
		name: "delete-account brief resolves to confirm-destructive",
		brief:
			"help me add a delete account flow with a warning where user has to type account name to confirm",
		expect: { topRecipe: "confirm-destructive" },
	},
	{
		name: "cmd-k brief resolves to command-palette",
		brief: "add a cmd-k command palette to the app",
		expect: { topRecipe: "command-palette" },
	},
	{
		name: "landing brief keeps resolving to landing-page",
		brief: "landing page with hero, pricing and faq",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-hero", "marketing-pricing", "marketing-faq"],
		},
	},
	// "website for a bakery…" used to return badge, cluster and empty: only the
	// filler words matched. Business and feature words now map to blocks.
	{
		name: "bakery brief resolves to the landing page and the local-business blocks",
		brief: "website for a bakery with photos, prices and opening hours",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-gallery", "marketing-price-list", "marketing-location", "marketing-hero"],
			excludes: ["badge", "cluster", "empty"],
		},
	},
	{
		name: "Spanish bakery brief resolves without accents",
		brief: "pagina web para una panaderia con precios",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-price-list", "marketing-hero"],
		},
	},
	{
		name: "Spanish brief resolves with accents and plurals",
		brief: "Página web para una panadería con fotos, precios, ubicación y horarios",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-gallery", "marketing-price-list", "marketing-location"],
		},
	},
	{
		name: "gym brief resolves to the landing page",
		brief: "a site for my gym with class schedule and membership prices",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-price-list", "marketing-location"],
		},
	},
	{
		name: "dentist brief picks up team, reviews and appointments",
		brief: "website for a dentist with our team, patient reviews and appointment booking",
		expect: {
			topRecipe: "landing-page",
			includes: ["marketing-team", "marketing-testimonial", "marketing-contact"],
		},
	},
	{
		name: "a store for a local business is a storefront, not a brochure page",
		brief: "online store for a bakery",
		expect: { topRecipe: "storefront-page", includes: ["commerce-product-grid"] },
	},
	{
		name: "Spanish store brief resolves to the storefront",
		brief: "tienda en línea de zapatos",
		expect: { topRecipe: "storefront-page" },
	},
	{
		name: "a dashboard for a local business is an app, not a brochure page",
		brief: "admin dashboard for a restaurant",
		expect: { topRecipe: "data-table-view", excludes: ["marketing-hero", "marketing-gallery"] },
	},
	{
		name: "a coffee shop is a place, not an online store",
		brief: "coffee shop website with menu and photos",
		expect: { topRecipe: "landing-page", includes: ["marketing-price-list", "marketing-gallery"] },
	},
	{
		name: "an online shop is a store",
		brief: "online shop for a bakery",
		expect: { topRecipe: "storefront-page" },
	},
	{
		name: "a login on a public website does not turn it into an app",
		brief: "gym website with member login and prices",
		expect: { topRecipe: "landing-page" },
	},
	{
		name: "'progress bar' is not a bar",
		brief: "progress bar",
		expect: { topComponent: "progress", excludes: ["marketing-hero"] },
	},
	{
		name: "'menu' alone still means the UI menu",
		brief: "dropdown menu",
		expect: { topComponent: "dropdown-menu" },
	},
	{
		name: "plural component names match the singular component",
		brief: "buttons",
		expect: { topComponent: "button" },
	},
	{
		name: "filler words alone match nothing",
		brief: "make it for me with the best of them",
		expect: { topRecipe: null, excludes: ["badge", "cluster", "empty"] },
	},
	{
		name: "a native brief is never offered web blocks",
		brief: "website for a bakery with photos",
		platform: "native",
		expect: { topRecipe: null, excludes: ["marketing-gallery", "marketing-hero"] },
	},
];

const failures: string[] = [];

for (const c of CASES) {
	const result = resolveSpec(c.brief, { platform: c.platform });
	const slugs = result.components.map((m) => m.component);
	const topRecipe = result.recipes[0]?.slug ?? null;
	const topRecipeScore = result.recipes[0]?.score ?? 0;
	const topComponent = result.components[0]?.component;

	if (c.expect.topRecipe !== undefined) {
		if (c.expect.topRecipe === null) {
			// Accept "no recipe" or "weak recipe under maxRecipeScore".
			const maxAllowed = c.expect.maxRecipeScore ?? 0;
			if (topRecipeScore > maxAllowed) {
				failures.push(
					`${c.name}: expected no recipe (or score <= ${maxAllowed}), got ${topRecipe}(${topRecipeScore})`,
				);
			}
		} else if (topRecipe !== c.expect.topRecipe) {
			failures.push(
				`${c.name}: expected top recipe ${c.expect.topRecipe}, got ${topRecipe}(${topRecipeScore})`,
			);
		}
	}
	if (c.expect.topComponent !== undefined && topComponent !== c.expect.topComponent) {
		failures.push(`${c.name}: expected top component ${c.expect.topComponent}, got ${topComponent}`);
	}
	for (const slug of c.expect.includes ?? []) {
		if (!slugs.includes(slug)) failures.push(`${c.name}: expected ${slug} in [${slugs.join(", ")}]`);
	}
	for (const slug of c.expect.excludes ?? []) {
		if (slugs.includes(slug)) failures.push(`${c.name}: did not expect ${slug} in [${slugs.join(", ")}]`);
	}
}

if (failures.length > 0) {
	console.error(`resolver: ${failures.length} regression(s)`);
	for (const f of failures) console.error(`  - ${f}`);
	process.exit(1);
}

console.error(`resolver: ${CASES.length} cases passed`);
