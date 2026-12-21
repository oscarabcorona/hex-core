/**
 * Application-map regression assertions. Runs as a standalone node script
 * via `pnpm -F @hex-core/payload test:map`. Same contract as
 * resolver.test.ts: all output on stderr, exit 0 = pass, 1 = fail.
 *
 * Cases fix the screen mapping for calibrated briefs — any scoring or
 * segmentation change must re-justify the brief or update the case
 * deliberately.
 */
import { createHash } from "node:crypto";
import { loadGraph } from "../graph/graph-loader.js";
import { buildApplicationMap, mapSchema, segmentBrief, stableStringifyMap } from "./map.js";

const failures: string[] = [];

/**
 * Record a failed assertion.
 * @param name - Case label
 * @param detail - What was expected vs observed
 */
function fail(name: string, detail: string): void {
	failures.push(`${name}: ${detail}`);
}

// ── Segmentation ──
const saasBrief =
	"a SaaS site with a landing page and pricing page, plus an admin dashboard with a data table";
const segments = segmentBrief(saasBrief);
if (segments.length !== 2) {
	fail("segmentBrief(saas)", `expected 2 segments, got ${segments.length}: ${JSON.stringify(segments)}`);
}

// ── SaaS brief: two page screens + one component-recipe screen ──
const saas = buildApplicationMap(saasBrief);
{
	const bySlug = new Map(saas.screens.map((s) => [s.recipe ?? s.id, s]));
	const landing = bySlug.get("landing-page");
	const pricing = bySlug.get("pricing-page");
	const dataTable = bySlug.get("data-table-view");
	if (!landing || landing.source !== "page-recipe") fail("saas", "expected landing-page page-recipe screen");
	if (!pricing || pricing.source !== "page-recipe") fail("saas", "expected pricing-page page-recipe screen");
	if (!dataTable || dataTable.source !== "recipe") fail("saas", "expected data-table-view recipe screen");
	if (landing && landing.confidence !== "high") {
		fail("saas", `landing confidence ${landing.confidence} !== high`);
	}
	if (landing && (!landing.sections || landing.sections.length === 0)) {
		fail("saas", "landing screen should carry its recipe sections");
	}
	if (!saas.install.components.includes("marketing-hero")) {
		fail("saas", "install missing marketing-hero");
	}
	if (saas.theme.preset !== "default") fail("saas", `theme ${saas.theme.preset} !== default`);
	if (saas.checklist.length === 0) fail("saas", "expected merged checklist items");
	if (saas.tokenBudget.total <= 0) fail("saas", "expected positive token budget");
}

// ── One segment naming three pages yields three page screens ──
const multi = buildApplicationMap("landing page with pricing page and checkout");
{
	const recipes = multi.screens.map((s) => s.recipe).sort();
	const expected = ["checkout-page", "landing-page", "pricing-page"];
	if (JSON.stringify(recipes) !== JSON.stringify(expected)) {
		fail("multi-page segment", `expected ${expected.join(",")}, got ${recipes.join(",")}`);
	}
}

// ── Local-business brief: one page, holding the sections the brief names ──
{
	const bakery = buildApplicationMap("website for a bakery with photos, prices and opening hours");
	const recipes = bakery.screens.map((s) => s.recipe).join(",");
	if (recipes !== "local-business-page") fail("bakery", `expected local-business-page, got ${recipes}`);
	if (bakery.theme.preset !== "default") fail("bakery", `theme ${bakery.theme.preset} !== default`);
	for (const slug of ["marketing-gallery", "marketing-price-list", "marketing-location"]) {
		if (!bakery.install.components.includes(slug)) fail("bakery", `install missing ${slug}`);
		if (!bakery.screens[0]?.sections?.some((s) => s.block === slug)) fail("bakery", `page has no ${slug} section`);
	}
}

// ── Each brief maps to the one screen it asks for ──
// `resolveSpec` can rank well while the map still comes out empty or as a
// whole page, because the map applies its own thresholds.
for (const [brief, expected] of [
	["web app for invoices", "app-page"],
	["crm app", "app-page"],
	["app for a gym to track workouts", "app-page"],
	["inventory app for a pharmacy", "app-page"],
	["kanban app", "kanban"],
	["calendar app", "calendar"],
	["add a cmd-k command palette to the app", "command-palette"],
	["settings screen to store user preferences", "settings-page"],
	["hotel booking calendar", "calendar"],
	["hotel booking form", "form"],
	["restaurant dropdown menu", "dropdown-menu"],
	["lawyer case management table", "table"],
	["online store for shoes", "storefront-page"],
	["landing page for a SaaS app", "landing-page"],
] as const) {
	const [screen] = buildApplicationMap(brief).screens;
	const got = screen?.recipe ?? screen?.components[0] ?? "nothing";
	if (got !== expected) fail(`map("${brief}")`, `expected ${expected}, got ${got}`);
}

// ── Every segment of a longer brief keeps its own answer ──
{
	const clinic = buildApplicationMap(
		"Web app for a clinic. Patient list with search. Appointment calendar for doctors. Billing table.",
	);
	const got = clinic.screens.map((s) => s.recipe ?? s.components[0]).join(",");
	if (got !== "app-page,app-grid-list,calendar,table") fail("clinic app", `got ${got}`);
}

// ── A brand-named preset is never picked by itself, even when a recipe names one ──
{
	const graph = loadGraph();
	const source = "recipe:landing-page";
	const branded = {
		...graph,
		nodes: graph.nodes.map((n) =>
			n.kind === "theme" ? { ...n, id: "theme:tesla", slug: "tesla", label: "tesla" } : n,
		),
		edges: graph.edges.map((e) => (e.target === "theme:default" ? { ...e, target: "theme:tesla" } : e)),
	};
	if (!branded.edges.some((e) => e.source === source && e.target === "theme:tesla")) {
		fail("brand preset", "fixture is stale: landing-page no longer links to a theme node");
	}
	const { preset } = buildApplicationMap("landing page", { graph: branded }).theme;
	if (preset !== "default") fail("brand preset", `expected default, got ${preset}`);
}

// ── Component-recipe brief ──
const kanban = buildApplicationMap("kanban board with drag and drop columns");
{
	const screen = kanban.screens[0];
	if (!screen || screen.recipe !== "kanban-board" || screen.source !== "recipe") {
		fail("kanban", `expected kanban-board recipe screen, got ${screen?.recipe ?? "none"}`);
	}
	// Install is the requires-closure superset of every screen's components.
	const direct = new Set(kanban.screens.flatMap((s) => s.components));
	for (const slug of direct) {
		if (!kanban.install.components.includes(slug)) {
			fail("kanban", `install missing direct component ${slug}`);
		}
	}
	if (!kanban.install.components.includes("dnd")) fail("kanban", "install missing dnd");
}

// ── Unmatchable brief degrades to an empty map, not an error ──
const nonsense = buildApplicationMap("qwzx florble grumpet");
if (nonsense.screens.length !== 0 || nonsense.install.components.length !== 0) {
	fail("nonsense", "expected empty screens and install");
}

// ── Emitted maps validate against their own schema ──
for (const [name, map] of [
	["saas", saas],
	["kanban", kanban],
	["nonsense", nonsense],
] as const) {
	const parsed = mapSchema.safeParse(JSON.parse(stableStringifyMap(map)));
	if (!parsed.success) fail(`schema(${name})`, parsed.error.issues[0]?.message ?? "invalid");
}

// ── Determinism: same brief ⇒ same bytes ──
if (stableStringifyMap(saas) !== stableStringifyMap(buildApplicationMap(saasBrief))) {
	fail("determinism", "two runs of the same brief produced different bytes");
}

// Two in-process runs share one memoized graph and one locale, so they
// cannot catch the collation hazard `compareStrings` exists to fix. Pin the
// actual bytes instead — this hash only moves when the registry or the
// builder legitimately changes, and it moves on a machine with a different
// ICU locale if a locale-sensitive sort ever creeps back in.
const saasDigest = createHash("sha256").update(stableStringifyMap(saas)).digest("hex");
const EXPECTED_SAAS_DIGEST = "6e22e245122cd43a408190855bf2fb19891acd531467a0a6b45857adf6035a0d";
if (saasDigest !== EXPECTED_SAAS_DIGEST) {
	fail(
		"determinism digest",
		`map bytes changed — expected ${EXPECTED_SAAS_DIGEST}, got ${saasDigest}. If the registry or builder changed deliberately, update EXPECTED_SAAS_DIGEST.`,
	);
}

// ── ReDoS regression (CodeQL js/polynomial-redos, PR #225) ──
// The split pattern's `\s+`-then-literal sequences and slugifyId's
// `/^-+|-+$/` both backtracked polynomially: 64k tabs took 2.2s and grew
// 4x per doubling. Briefs are uncontrolled (`hex map --spec <file>`), so
// this is a real hang. The bound is deliberately loose — it only has to
// separate "linear" (sub-millisecond) from "quadratic" (seconds).
const REDOS_BUDGET_MS = 1_000;
for (const [label, input] of [
	["whitespace run", `a${"\t".repeat(200_000)}plusX`],
	["hyphen run", `build me a ${"-".repeat(200_000)} thing`],
] as const) {
	const started = process.hrtime.bigint();
	segmentBrief(input);
	buildApplicationMap(input);
	const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
	if (elapsed > REDOS_BUDGET_MS) {
		fail(
			`redos (${label})`,
			`took ${elapsed.toFixed(0)}ms on a 200k-char adversarial brief (budget ${REDOS_BUDGET_MS}ms) — a polynomial regex has been reintroduced`,
		);
	}
}

if (failures.length > 0) {
	console.error(`map: ${failures.length} regression(s)`);
	for (const f of failures) console.error(`  - ${f}`);
	process.exit(1);
}

console.error("map: all cases passed");
