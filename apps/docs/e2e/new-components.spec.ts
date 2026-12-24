import { expect, type Page, test } from "@playwright/test";
import { waitForHydration } from "./hydration";

/**
 * Real-browser checks for behavior that jsdom can't prove: native focus,
 * pointer drags, layout and top layers.
 */

/**
 * Open a component page and return its live preview.
 * @param page - Playwright page
 * @param slug - Component slug
 * @returns The preview panel
 */
async function openPreview(page: Page, slug: string) {
	await page.goto(`/docs/components/${slug}`);
	const preview = page.getByRole("tabpanel", { name: "Preview" }).first();
	await expect(preview).toBeVisible();
	await waitForHydration(preview.locator("*").last());
	return preview;
}

test.describe("new components", () => {
	test("confirmation sends one decision and keeps the result", async ({ page }) => {
		const preview = await openPreview(page, "confirmation");
		await preview.getByRole("button", { name: "Refund $40.00" }).dblclick();
		await expect(preview.getByText("Approved")).toHaveCount(2);
		await expect(preview.getByRole("button", { name: "Refund $40.00" })).toHaveCount(0);
	});

	test("mentions closes its list after a pick and Enter adds a line", async ({ page }) => {
		const preview = await openPreview(page, "mentions");
		const comment = preview.getByLabel("Comment");
		await comment.fill("");
		await comment.pressSequentially("@gra");
		await expect(page.getByRole("listbox")).toBeVisible();
		await comment.press("Enter");
		await expect(comment).toHaveValue("@Grace Hopper ");
		await expect(page.getByRole("listbox")).toHaveCount(0);
		await comment.press("Enter");
		await expect(comment).toHaveValue("@Grace Hopper \n");
	});

	test("number field steps, clamps and formats", async ({ page }) => {
		const preview = await openPreview(page, "number-field");
		const seats = preview.getByLabel("Seats");
		await seats.focus();
		await seats.press("ArrowUp");
		await expect(seats).toHaveValue("6");
		await seats.fill("900");
		await seats.blur();
		await expect(seats).toHaveValue("50");
		await expect(preview.getByLabel("Budget")).toHaveValue("$1,200.00");
	});

	test("tags input refuses a bad tag and adds a good one", async ({ page }) => {
		const preview = await openPreview(page, "tags-input");
		const invite = preview.getByLabel("Invite people");
		await invite.fill("nope");
		await invite.press("Enter");
		await expect(preview.getByText("nope is not an email address")).toBeVisible();
		await invite.fill("ana@example.com");
		await invite.press("Enter");
		await expect(preview.getByText("ana@example.com", { exact: true })).toBeVisible();
		await expect(invite).toHaveValue("");
	});

	test("date range picker applies a preset and gives focus back", async ({ page }) => {
		const preview = await openPreview(page, "date-range-picker");
		const trigger = preview.getByRole("button", { name: /report period/i });
		await trigger.click();
		await page.getByRole("button", { name: "November", exact: true }).click();
		await page.keyboard.press("Escape");
		await expect(trigger).toContainText("Nov");
		await expect(trigger).toBeFocused();
	});

	test("carousel moves with its buttons", async ({ page }) => {
		const preview = await openPreview(page, "carousel");
		const second = preview.getByText("New people ship on their first day now.");
		await expect(second).not.toBeInViewport();
		await preview.getByRole("button", { name: /next/i }).click();
		await expect(second).toBeInViewport();
	});

	test("days hidden by a minimum stay under their weekday", async ({ page }) => {
		const preview = await openPreview(page, "date-time-picker");
		await preview.getByRole("button", { name: /starts \(24-hour\)/i }).click();
		// December 1, 2026 is a Tuesday, and the demo's minimum.
		const first = page.locator('td[data-day="2026-12-01"]');
		await expect(first).toBeVisible();
		const tuesday = page.getByRole("dialog").locator("thead th").nth(2);
		// Within a pixel or so: the popup may still be scaling in.
		await expect
			.poll(async () => {
				const [day, header] = [await first.boundingBox(), await tuesday.boundingBox()];
				return day && header ? Math.abs(day.x - header.x) : null;
			})
			.toBeLessThan(1.5);
	});

	test("typing over a clicked date segment replaces it", async ({ page }) => {
		const preview = await openPreview(page, "date-field");
		const group = preview.getByRole("group", { name: /day first/i });
		const day = group.getByRole("spinbutton").first();
		await day.click();
		await day.click();
		await page.keyboard.type("28022026", { delay: 30 });
		await expect(group.getByRole("spinbutton").nth(0)).toHaveValue("28");
		await expect(group.getByRole("spinbutton").nth(1)).toHaveValue("02");
		await expect(group.getByRole("spinbutton").nth(2)).toHaveValue("2026");
	});
});
