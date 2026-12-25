import { defineConfig, devices } from "@playwright/test";

/**
 * Port the suite drives. Overridable because the default is a popular squat
 * target: with `reuseExistingServer` on, an unrelated dev server already
 * holding the port is silently adopted, and whatever it renders ends up in
 * the visual baselines. Set `PLAYWRIGHT_PORT` to run beside one.
 */
const PORT = process.env.PLAYWRIGHT_PORT ?? "3000";
const BASE_URL = `http://localhost:${PORT}`;

/**
 * Serve the pre-built app (`next start`) instead of compiling on demand
 * (`next dev`). Always on in CI; `PLAYWRIGHT_PROD=1` opts a local run in.
 *
 * `next dev` compiles each route on first request, so a parallel run makes
 * six workers race the compiler at once. The heavy pages — the `showcase-*`
 * recipes, the motion demos, the audio components — lose that race and blow
 * the 30s navigation budget, which reads as 33 visual "failures" that are
 * really compile timeouts. Against a prod build the same specs finish in
 * seconds. `pnpm regression` sets this; a bare `pnpm test:visual` still gets
 * the fast dev-server watch loop.
 */
const USE_PROD_SERVER = Boolean(process.env.CI || process.env.PLAYWRIGHT_PROD);

/** `PLAYWRIGHT_ALL=1` also runs the specs in Firefox and WebKit; the visual baselines are Chromium only. */
const ALL_BROWSERS = process.env.PLAYWRIGHT_ALL === "1";
const VISUAL_SPEC = /visual\.spec\.ts/;

/**
 * Local-only Playwright config. `webServer` boots `next dev` on {@link PORT}
 * and tears it down when the run ends. Reuses an already-running dev server
 * when not on CI so `test:ui` is fast in a watch loop.
 */
export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	/*
	 * Local worker cap. Playwright defaults to `ceil(cpus/2)`, so the pool
	 * scales with whatever machine the suite lands on — 6 on a 12-core box,
	 * more on a bigger one. Past ~4 the workers contend for CPU and
	 * a picture no longer settles in time (5s when this was measured) on the heavier
	 * demos, so the run gets slower AND flakier: 6 workers measured 3.3m with
	 * `input` flaking in both themes, 4 workers 2.1m fully green. Matches the
	 * concurrency ceiling `scripts/a11y-audit.ts` already applies. CI keeps the
	 * default, which is already 1 on a 2-vCPU runner.
	 */
	workers: process.env.CI ? undefined : 4,
	use: {
		baseURL: BASE_URL,
		trace: "on-first-retry",
		// Suppresses CSS animations / motion-driven flicker in visual diffs
		// without breaking interaction-driven e2e specs.
		reducedMotion: "reduce",
	},
	// Visual regression tolerance. On one machine, two runs differ by at most 4
	// of 255 levels in a color, and `threshold` sits just above that. The looser
	// values before (0.2, with 1% of the pixels) let a new page background and a
	// missing error border pass for eight months. Playwright still skips most of a
	// faint one-pixel line, as smoothing, so a test of the classes has to hold
	// those. Another platform draws text differently, so only macOS baselines are
	// committed (`*-chromium-darwin.png`).
	expect: {
		toHaveScreenshot: { threshold: 0.02 },
	},
	projects: [
		{ name: "chromium", use: { ...devices["Desktop Chrome"] } },
		...(ALL_BROWSERS
			? [
					{ name: "firefox", use: { ...devices["Desktop Firefox"] }, testIgnore: VISUAL_SPEC },
					{ name: "webkit", use: { ...devices["Desktop Safari"] }, testIgnore: VISUAL_SPEC },
				]
			: []),
	],
	/*
	 * Prod-server runs (CI, or PLAYWRIGHT_PROD=1) serve a build produced
	 * earlier — by the CI workflow, or by the `pnpm build` step of
	 * `pnpm regression` — so nothing is rebuilt here. They also never adopt an
	 * already-running server, which is what keeps a foreign dev server off the
	 * baselines. Default local runs use `next dev` for a fast watch loop.
	 */
	webServer: {
		command: USE_PROD_SERVER ? `pnpm start -p ${PORT}` : `pnpm dev -p ${PORT}`,
		url: BASE_URL,
		reuseExistingServer: !USE_PROD_SERVER,
		timeout: 180_000,
	},
});
