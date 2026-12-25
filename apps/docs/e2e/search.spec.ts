import { expect, test } from "@playwright/test";

test.describe("⌘K search palette", () => {
	test("opens, narrows on typed query, Enter navigates", async ({ page }) => {
		await page.goto("/docs/components/avatar");

		// Click the search trigger (the chromium keyboard shortcut is flaky
		// across platforms; clicking the button always works).
		await page.getByRole("button", { name: /search docs/i }).first().click();

		const input = page.getByPlaceholder("Search docs…");
		await expect(input).toBeVisible();
		await input.fill("but");

		// First matching row — the results are options of the "Search results" listbox.
		const results = page.getByRole("listbox", { name: /search results/i });
		const firstResult = results.getByRole("option").first();
		await expect(firstResult).toBeVisible();
		await expect(firstResult).toContainText(/button/i);

		// <mark> is scoped to the results list so highlights elsewhere can't
		// false-positive.
		await expect(results.locator("mark").first()).toBeVisible();

		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/docs\/components\/button$/);
	});

	test("Esc closes the palette", async ({ page }) => {
		await page.goto("/docs");
		await page.getByRole("button", { name: /search docs/i }).first().click();

		const input = page.getByPlaceholder("Search docs…");
		await expect(input).toBeVisible();

		await page.keyboard.press("Escape");
		await expect(input).toBeHidden();
	});

	test("arrow keys keep the highlighted result announced and in view", async ({ page }) => {
		await page.goto("/docs");
		await page.getByRole("button", { name: /search docs/i }).first().click();
		const input = page.getByRole("combobox", { name: /search query/i });
		await input.fill("a");
		await expect(page.getByRole("option").nth(9)).toBeAttached();
		for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowDown");

		const active = page.getByRole("option", { selected: true });
		await expect(active).toHaveCount(1);
		await expect(input).toHaveAttribute("aria-activedescendant", (await active.getAttribute("id")) ?? "");
		await expect
			.poll(() =>
				active.evaluate((row) => {
					const list = row.closest('[role="listbox"]')?.getBoundingClientRect();
					const box = row.getBoundingClientRect();
					return list !== undefined && box.bottom <= list.bottom + 1 && box.top >= list.top - 1;
				}),
			)
			.toBe(true);
	});

	test("the shortcut reopens the palette with an empty query", async ({ page }) => {
		await page.goto("/docs");
		await page.getByRole("button", { name: /search docs/i }).first().click();
		const input = page.getByPlaceholder("Search docs…");
		await input.fill("zzzz");
		await page.keyboard.press("ControlOrMeta+k");
		await expect(input).toBeHidden();
		await page.keyboard.press("ControlOrMeta+k");
		await expect(input).toHaveValue("");
	});

	for (const [query, href] of [
		["theming", "/docs/theming"],
		["installation", "/docs/installation"],
		["mcp", "/docs/mcp"],
	] as const) {
		test(`finds the ${query} guide`, async ({ page }) => {
			await page.goto("/docs");
			await page.getByRole("button", { name: /search docs/i }).first().click();
			await page.getByPlaceholder("Search docs…").fill(query);
			await expect(page.getByRole("option").first()).toContainText("Guide");
			await page.keyboard.press("Enter");
			await expect(page).toHaveURL(new RegExp(`${href}$`));
		});
	}
});
