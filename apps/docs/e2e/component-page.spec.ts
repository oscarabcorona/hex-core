import { expect, test } from "@playwright/test";
import { waitForHydration } from "./hydration";

test.describe("component page", () => {
	test("Preview/Code tabs + copy button", async ({ page }) => {
		await page.goto("/docs/components/button");

		const codeTab = page.getByRole("tab", { name: "Code" });
		await expect(codeTab).toBeVisible();
		await codeTab.click();

		// Shiki-highlighted content has [data-shiki] wrapper.
		await expect(page.locator("[data-shiki]").first()).toBeVisible();

		const copyButton = page.getByRole("button", { name: /copy code/i }).first();
		await expect(copyButton).toBeVisible();
	});

	test("edit on github link present in footer", async ({ page }) => {
		await page.goto("/docs/components/button");
		const editLink = page.getByRole("link", { name: /edit this page on github/i });
		await expect(editLink).toBeVisible();
		const href = await editLink.getAttribute("href");
		expect(href).toContain(
			"github.com/oscarabcorona/hex-core/edit/main/registry/items/button.json",
		);
	});
});

/*
 * TOC rail is `xl:block` only. Use test.use() to pin the viewport BEFORE
 * goto so the initial layout includes the TOC — avoids a resize-mid-test
 * race.
 */
test.describe("component page (xl viewport)", () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test("TOC click updates the hash", async ({ page }) => {
		await page.goto("/docs/components/button");
		const apiLink = page.locator(
			'nav[aria-label="On this page"] a[href="#api-reference"]:visible',
		);
		await expect(apiLink).toBeVisible();
		await apiLink.click();
		await expect(page).toHaveURL(/#api-reference$/);
	});

	test("clicking the last TOC entry highlights that entry", async ({ page }) => {
		await page.goto("/docs/faq");
		const last = page.locator('nav[aria-label="On this page"]:visible a').last();
		await last.click();
		await expect(page).toHaveURL(/#contrib$/);
		// Outlast the scroll and the scroll-spy pass that used to override it.
		await page.waitForTimeout(600);
		await expect(last).toHaveClass(/font-medium/);
	});

	test("Back highlights the entry it returns to", async ({ page }) => {
		await page.goto("/docs/theming");
		const entries = page.locator('nav[aria-label="On this page"]:visible a');
		await entries.nth(1).click();
		await entries.last().click();
		await expect(entries.last()).toHaveClass(/font-medium/);
		await page.goBack();
		await expect(entries.nth(1)).toHaveClass(/font-medium/);
		await expect(entries.last()).not.toHaveClass(/font-medium/);
	});
});

test.describe("component page (phone viewport)", () => {
	test.use({ viewport: { width: 375, height: 740 } });

	test("the props table can be scrolled from the keyboard", async ({ page }) => {
		await page.goto("/docs/components/button");
		const region = page.getByRole("region", { name: "Props" });
		await region.focus();
		await expect(region).toBeFocused();
	});
});

/*
 * Pages are built once and read for weeks. A demo that renders "today" during
 * the build no longer matches in the browser, and React throws the page's
 * server markup away.
 */
test.describe("date components on a page built weeks ago", () => {
	const slugs = [
		"calendar",
		"date-field",
		"date-picker",
		"date-range-picker",
		"date-time-picker",
		"month-picker",
		"schedule",
	];
	for (const slug of slugs) {
		test(`${slug} hydrates without errors`, async ({ page }) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await page.clock.setFixedTime(new Date(Date.now() + 40 * 24 * 60 * 60 * 1000));
			await page.goto(`/docs/components/${slug}`);
			await waitForHydration(page.getByRole("tab", { name: "Code" }));
			await page.getByRole("tab", { name: "Code" }).click();
			await expect(page.getByRole("tab", { name: "Code" })).toHaveAttribute("data-state", "active");
			expect(errors).toEqual([]);
		});
	}
});

test.describe("popups with reduced motion", () => {
	test.use({ contextOptions: { reducedMotion: "reduce" } });

	for (const slug of ["accordion", "dialog", "drawer", "dropdown-menu", "popover", "select", "sheet"]) {
		test(`${slug} opens without moving`, async ({ page }) => {
			await page.goto(`/docs/components/${slug}`);
			await page.evaluate(() => {
				const seen: string[] = [];
				Object.assign(window, { seen });
				document.addEventListener(
					"animationstart",
					(event) => {
						if (event.target instanceof HTMLElement) seen.push(event.animationName);
					},
					true,
				);
			});
			const trigger = page
				.locator('[role="tabpanel"][data-state="active"]')
				.locator('[aria-haspopup], [aria-expanded="false"], [role="combobox"]')
				.first();
			await waitForHydration(trigger);
			await trigger.click();
			await expect(page.locator('[data-state="open"]').first()).toBeVisible();
			await page.waitForTimeout(100);
			expect(await page.evaluate(() => Reflect.get(window, "seen"))).toEqual([]);
		});
	}

	test("Canvas nodes follow the dark theme, and your own colors win", async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem("hex-core-theme", "dark"));
		await page.goto("/docs/components/canvas");
		const node = page.locator(".react-flow__node-default").first();
		await expect(node).toHaveCSS("background-color", "rgb(31, 34, 40)");
		await expect(node).toHaveCSS("color", "rgb(221, 224, 233)");

		await node.evaluate((element) => element.style.setProperty("background", "rgb(255, 243, 196)"));
		await expect(node).toHaveCSS("background-color", "rgb(255, 243, 196)");
		// Light text could not be read on it.
		await expect(node).toHaveCSS("color", "rgb(34, 34, 34)");

		await page.addStyleTag({ content: ".react-flow__node.mine { background: rgb(0, 80, 0); }" });
		const other = page.locator(".react-flow__node-default").nth(1);
		await other.evaluate((element) => element.classList.add("mine"));
		await expect(other).toHaveCSS("background-color", "rgb(0, 80, 0)");
	});
});
