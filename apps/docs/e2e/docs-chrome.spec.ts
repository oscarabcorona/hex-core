import { expect, test } from "@playwright/test";

test.describe("docs chrome", () => {
	test("/docs index renders the populated category sections", async ({ page }) => {
		await page.goto("/docs");
		await expect(page.getByRole("heading", { name: "Components", level: 1 })).toBeVisible();
		// Registry ships 7 populated categories (Primitives + AI + Motion +
		// Artifacts + Components + Blocks + Hooks). Assert exact names + order
		// so a silent drop or reorder is caught — the Artifacts group was
		// missing from CATEGORY_ORDER for months and 23 items were invisible.
		const categories = page.locator("main h2");
		await expect(categories).toHaveText([
			"Primitives",
			"AI",
			"Motion",
			"Artifacts",
			"Components",
			"Blocks",
			"Hooks",
		]);
	});

	test("sidebar navigation + active highlight", async ({ page }) => {
		await page.goto("/docs/components/button");
		const buttonLink = page.locator('aside nav a[href="/docs/components/button"]');
		await expect(buttonLink).toBeVisible();
		await expect(buttonLink).toHaveClass(/font-medium/);
		await expect(buttonLink).toHaveAttribute("aria-current", "page");
	});

	test("theme toggle flips html.dark", async ({ page }) => {
		await page.goto("/docs/components/button");
		const html = page.locator("html");

		// Wait for next-themes' inline script to hydrate the class attribute so
		// `before` is stable before the first click.
		await expect(html).toHaveClass(/\b(light|dark)\b/);
		const before = await html.getAttribute("class");

		await page.getByRole("button", { name: /switch to (dark|light) theme/i }).click();
		await expect
			.poll(async () => html.getAttribute("class"))
			.not.toBe(before);
	});
});

test.describe("docs chrome accessibility", () => {
	test("skip link is the first stop and jumps past the sidebar", async ({ page, browserName }) => {
		await page.goto("/docs/components/button");
		// Safari only tabs to links with Option held, unless the user changes a setting.
		await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
		const skip = page.getByRole("link", { name: "Skip to content" });
		await expect(skip).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(page.locator("#content")).toBeFocused();
	});

	test("the brand link is named by its visible text", async ({ page }) => {
		await page.goto("/");
		const brand = page.getByRole("link", { name: /^Hex Core v\d+\.\d+\.\d+$/ });
		await expect(brand).toHaveAttribute("href", "/");
	});

	for (const route of ["/docs/faq", "/docs/theming"]) {
		test(`${route} never skips a heading level`, async ({ page }) => {
			await page.goto(route);
			const levels = await page
				.locator("h1, h2, h3, h4, h5, h6")
				.evaluateAll((nodes) => nodes.map((n) => Number(n.tagName.slice(1))));
			for (const [i, level] of levels.entries()) {
				expect(level - (levels[i - 1] ?? 0), `heading ${i} of ${levels.join("")}`).toBeLessThanOrEqual(1);
			}
		});
	}

	for (const route of [
		"/native",
		"/native/native-button",
		"/landing",
		"/pricing",
		"/product",
		"/store",
		"/checkout",
		"/order",
		"/about",
		"/sign-in",
		"/sign-up",
		"/forgot-password",
		"/reset-password",
		"/verify-email",
		"/verify-otp",
	]) {
		test(`${route} has one main landmark`, async ({ page }) => {
			await page.goto(route);
			await expect(page.locator("main")).toHaveCount(1);
		});
	}

	test("sample sign-up links stay on the page", async ({ page }) => {
		await page.goto("/sign-up");
		await expect(page.locator('a[href="/terms"], a[href="/privacy"]')).toHaveCount(0);
	});

	test("/docs/components sends readers to the component index", async ({ page }) => {
		await page.goto("/docs/components");
		await expect(page).toHaveURL(/\/docs$/);
	});
});

test.describe("docs chrome rendering", () => {
	for (const colorScheme of ["light", "dark"] as const) {
		test(`code lines have no background of their own (${colorScheme})`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.goto("/docs/theming");
			await expect(page.locator("[data-shiki] .line").first()).toHaveCSS(
				"background-color",
				"rgba(0, 0, 0, 0)",
			);
		});
	}

	test("printing from dark mode uses dark text", async ({ page }) => {
		await page.emulateMedia({ colorScheme: "dark" });
		await page.goto("/docs/theming");
		await expect(page.locator("html")).toHaveClass(/\bdark\b/);
		await page.emulateMedia({ colorScheme: "dark", media: "print" });
		// --slate-950, the light theme's foreground.
		await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(20, 25, 36)");
		await expect(page.locator("header").first()).toBeHidden();
	});

	test("printing from dark mode uses every light color", async ({ page }) => {
		/** The value of each token the dark theme sets, as it prints. */
		const printed = () =>
			page.evaluate(() => {
				const names = new Set<string>();
				const collect = (rules: CSSRuleList) => {
					for (const rule of rules) {
						if (rule instanceof CSSStyleRule && rule.selectorText === ".dark") {
							for (const name of rule.style) names.add(name);
						}
						if (rule instanceof CSSLayerBlockRule) collect(rule.cssRules);
					}
				};
				for (const sheet of document.styleSheets) collect(sheet.cssRules);
				names.delete("--shadow-glow"); // Not a color token, and unused.
				const root = getComputedStyle(document.documentElement);
				return Object.fromEntries([...names].map((name) => [name, root.getPropertyValue(name)]));
			});
		await page.emulateMedia({ colorScheme: "light", media: "print" });
		await page.goto("/docs/components/button");
		await expect(page.locator("html")).toHaveClass(/\blight\b/);
		const light = await printed();
		expect(Object.keys(light)).toContain("--secondary");
		// On screen first: Firefox doesn't report a new color scheme while it prints.
		await page.emulateMedia({ colorScheme: "dark", media: "screen" });
		await expect(page.locator("html")).toHaveClass(/\bdark\b/);
		await page.emulateMedia({ colorScheme: "dark", media: "print" });
		expect(await printed()).toEqual(light);
	});

	test("the browser does not download the components manifest", async ({ page }) => {
		const scripts: Array<Promise<boolean>> = [];
		page.on("response", (response) => {
			if (response.request().resourceType() !== "script") return;
			scripts.push(response.text().then((source) => source.includes("peerDependenciesMeta")));
		});
		await page.goto("/docs/components/button", { waitUntil: "load" });
		const hasManifest = await Promise.all(scripts);
		expect(hasManifest.length).toBeGreaterThan(0);
		expect(hasManifest).not.toContain(true);
	});
});

test.describe("page metadata", () => {
	for (const [route, title] of [
		["/docs/theming", "Theming — Hex Core"],
		["/docs/components/button", "Button — Hex Core"],
		["/native/native-button", "Button (React Native) — Hex Core"],
	] as const) {
		test(`${route} describes itself`, async ({ page }) => {
			await page.goto(route);
			const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
			expect(new URL(canonical ?? "").pathname).toBe(route);
			await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
			await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title);
			await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
				"content",
				/opengraph-image/,
			);
		});
	}

	test("sample pages stay out of search engines", async ({ page }) => {
		for (const route of ["/landing", "/store", "/sign-up"]) {
			await page.goto(route);
			await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
		}
	});
});

test.describe("docs chrome on phones", () => {
	test.use({ viewport: { width: 375, height: 740 } });

	test("tapping a link in the menu closes it and frees the page", async ({ page }) => {
		await page.goto("/docs/faq");
		await page.getByRole("button", { name: "Open navigation menu" }).click();
		const menu = page.getByRole("dialog", { name: "Navigation menu" });
		await menu.locator('a[href="/docs/mcp"]').click();
		await expect(page).toHaveURL(/\/docs\/mcp$/);
		await expect(menu).toHaveCount(0);
		await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
	});

	test("native pages keep a side margin", async ({ page }) => {
		await page.goto("/native");
		const box = await page.getByRole("heading", { level: 1 }).boundingBox();
		expect(box?.x ?? 0).toBeGreaterThanOrEqual(16);
	});
});

test.describe("docs chrome at 320px", () => {
	test.use({ viewport: { width: 320, height: 640 } });

	for (const route of ["/", "/app", "/docs", "/docs/blocks", "/docs/spec-driven", "/native"]) {
		test(`${route} does not scroll sideways`, async ({ page }) => {
			await page.goto(route);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}

	test("motion tables scroll instead of being cut off", async ({ page }) => {
		await page.goto("/docs/motion");
		const tables = page.locator("main table");
		await expect(tables).toHaveCount(3);
		for (const table of await tables.all()) {
			await expect(table.locator("..")).toHaveCSS("overflow-x", "auto");
			await expect(table.locator("..")).toHaveAttribute("tabindex", "0");
		}
	});
});

test.describe("pricing", () => {
	test("Talk to sales is readable on the panel", async ({ page }) => {
		await page.goto("/pricing");
		const link = page.getByRole("link", { name: "Talk to sales" });
		await expect(link).toHaveClass(/text-primary-foreground/);
	});
});
