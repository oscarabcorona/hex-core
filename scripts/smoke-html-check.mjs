/**
 * Browser half of `smoke-html.sh`: serve the built page, run axe, and drive
 * the interactive items with the keyboard and pointer, in Chromium and WebKit.
 *
 *   node scripts/smoke-html-check.mjs <dist dir>
 *
 * Exits non-zero, printing each failure, when anything is wrong.
 */
import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium, webkit } from "playwright";

const dist = path.resolve(process.argv[2] ?? "dist");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

const server = http.createServer((req, res) => {
	const url = new URL(req.url ?? "/", "http://localhost");
	const file = path.join(dist, url.pathname === "/" ? "index.html" : url.pathname);
	if (!file.startsWith(dist) || !fs.existsSync(file)) {
		res.writeHead(404).end();
		return;
	}
	res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
	fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, resolve));
const address = server.address();
const port = typeof address === "object" && address !== null ? address.port : 0;

const failures = [];

/**
 * Wait up to a second for a condition in the page. The popover `toggle`
 * event is dispatched a task after the popover opens, so state its handler
 * sets is not there on the very next line.
 * @param {import("playwright").Page} page - The page under test
 * @param {() => boolean} condition - Runs in the browser
 * @returns {Promise<boolean>} Whether it became true in time
 */
const eventually = (page, condition) =>
	page.waitForFunction(condition, null, { timeout: 1000 }).then(
		() => true,
		() => false,
	);

/**
 * Run every check against the page in one browser.
 * @param {import("playwright").BrowserType} engine - The browser to launch
 */
async function checkIn(engine) {
	const check = (ok, message) => {
		if (!ok) failures.push(`${engine.name()}: ${message}`);
	};
	const browser = await engine.launch();
	try {
		// axe needs a page from an explicit context, not browser.newPage().
		const context = await browser.newContext();
		const page = await context.newPage();
		page.on("pageerror", (error) => check(false, `page error: ${error.message}`));
		await page.goto(`http://localhost:${port}/`);

		const axe = async (state) => {
			// Let the open animation finish: axe reads colors mid-fade as low contrast.
			await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
			const { violations } = await new AxeBuilder({ page }).analyze();
			for (const v of violations) check(false, `axe, ${state}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
		};
		const isOpen = (selector) => page.locator(selector).evaluate((el) => el.matches(":popover-open"));
		/** Whether an anchored popover sits right under or over its trigger. */
		const isBeside = async (popover, trigger) => {
			const [p, t] = [await page.locator(popover).boundingBox(), await page.locator(trigger).boundingBox()];
			if (!p || !t) return false;
			const gap = Math.min(Math.abs(p.y - (t.y + t.height)), Math.abs(t.y - (p.y + p.height)));
			return gap < 12 && p.x < t.x + t.width && t.x < p.x + p.width;
		};

		await axe("at rest");

		// The stylesheet applied: a primary button is not the browser's grey.
		const bg = await page.locator("section[aria-labelledby=smoke-button] button").first().evaluate((el) => getComputedStyle(el).backgroundColor);
		check(bg !== "rgb(239, 239, 239)" && bg !== "rgba(0, 0, 0, 0)", `the primary button is unstyled (${bg})`);

		// A disabled field dims its label, and native controls follow the theme.
		for (const id of ["hex-checkbox-locked", "hex-switch-managed"]) {
			const opacity = await page.locator(`label[for=${id}]`).evaluate((el) => getComputedStyle(el).opacity);
			check(opacity === "0.7", `the label of the disabled #${id} is not dimmed (${opacity})`);
		}
		const scheme = await page.evaluate(() => {
			const read = () => getComputedStyle(document.querySelector("select")).colorScheme;
			const light = read();
			document.documentElement.classList.add("dark");
			const dark = read();
			document.documentElement.classList.remove("dark");
			return `${light} ${dark}`;
		});
		check(scheme === "light dark", `the native select does not follow the theme (${scheme})`);

		// Dialog: opens as a modal, focus moves in, the page behind does not
		// scroll, Escape closes, focus returns.
		const trigger = page.locator("[data-hex-open]");
		await trigger.focus();
		await page.keyboard.press("Enter");
		check(await page.locator("dialog").evaluate((d) => d.open && d.matches(":modal")), "the dialog did not open as a modal");
		check(await page.evaluate(() => document.activeElement?.closest("dialog") !== null), "focus did not move into the dialog");
		check(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY === "hidden"), "the page scrolls behind the dialog");
		await axe("dialog open");
		await page.keyboard.press("Escape");
		check(!(await page.locator("dialog").evaluate((d) => d.open)), "Escape did not close the dialog");
		check(await trigger.evaluate((el) => el === document.activeElement), "focus did not return to the dialog trigger");
		check(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY !== "hidden"), "the page stays locked after the dialog closed");

		// Tabs: ArrowRight selects the next tab and shows its panel.
		await page.locator("[role=tab]").first().focus();
		await page.keyboard.press("ArrowRight");
		check((await page.locator("[role=tab]").nth(1).getAttribute("aria-selected")) === "true", "ArrowRight did not select the next tab");
		check(!(await page.locator("#hex-panel-password").isHidden()), "the selected tab's panel is hidden");

		// Popover: opens beside its trigger; without anchor support, centered.
		const popoverTrigger = "[popovertarget=hex-popover-dimensions]";
		await page.locator(popoverTrigger).focus();
		await page.keyboard.press("Enter");
		check(await isOpen("#hex-popover-dimensions"), "the popover did not open");
		await axe("popover open");
		check(await isBeside("#hex-popover-dimensions", popoverTrigger), "the popover is not beside its trigger");
		await page.keyboard.press("Escape");

		// Menu: opens from its trigger, focus lands on the first item, Down moves,
		// the pointer takes focus with it, Escape closes.
		const menuTrigger = page.locator("[aria-haspopup=menu]");
		await menuTrigger.focus();
		await page.keyboard.press("ArrowDown");
		check(await isOpen("[role=menu]"), "ArrowDown on the trigger did not open the menu");
		check(
			await eventually(page, () => document.querySelector("[aria-haspopup=menu]")?.getAttribute("aria-expanded") === "true"),
			"the menu trigger's aria-expanded is not true",
		);
		check(
			await eventually(page, () => document.activeElement?.textContent?.trim().startsWith("Profile") === true),
			"focus is not on the first menu item",
		);
		await axe("menu open");
		check(await isBeside("[role=menu]", "[aria-haspopup=menu]"), "the menu is not beside its trigger");
		await page.keyboard.press("ArrowDown");
		check(await page.evaluate(() => document.activeElement?.textContent?.trim().startsWith("Billing")), "ArrowDown did not move to the next item");
		await page.locator("[role=menuitem]", { hasText: "Log out" }).hover();
		check(await page.evaluate(() => document.activeElement?.textContent?.trim() === "Log out"), "focus did not follow the pointer in the menu");
		await page.keyboard.press("Escape");
		check(!(await isOpen("[role=menu]")), "Escape did not close the menu");
		check(await eventually(page, () => document.activeElement?.getAttribute("aria-haspopup") === "menu"), "focus did not return to the menu trigger");

		// Tooltip: shown by hover, reachable by the pointer, dismissed by Escape
		// from anywhere; keyboard focus shows it at once.
		const tip = "[role=tooltip]";
		await page.locator("[data-hex-tooltip]").hover();
		check(await eventually(page, () => document.querySelector("[role=tooltip]")?.matches(":popover-open") === true), "hover did not show the tooltip");
		check(await isBeside(tip, "[data-hex-tooltip]"), "the tooltip is not beside its trigger");
		await page.locator(tip).hover();
		await page.waitForTimeout(400);
		check(await isOpen(tip), "the tooltip closed when the pointer moved onto it");
		await page.keyboard.press("Escape");
		check(!(await isOpen(tip)), "Escape did not hide the hovered tooltip");
		await page.mouse.move(0, 0);
		await page.locator("[data-hex-tooltip]").focus();
		check(await isOpen(tip), "focus did not show the tooltip");
		await axe("tooltip open");

		// Code block: the copy button says what happened. Only Chromium lets a
		// test grant the clipboard; elsewhere either answer is right.
		if (engine === chromium) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		const copy = page.locator("[data-hex-copy]").first();
		await copy.click();
		check(
			await eventually(page, () => /^Cop(ied|y failed)$/.test(document.querySelector("[data-hex-copy]")?.getAttribute("aria-label") ?? "")),
			"the copy button did nothing",
		);
		if (engine === chromium) {
			check((await page.evaluate(() => navigator.clipboard.readText())) === "pnpm add @hex-core/components", "the copy button copied the wrong text");
		}
	} finally {
		await browser.close();
	}
}

try {
	for (const engine of [chromium, webkit]) await checkIn(engine);
} finally {
	server.close();
}

if (failures.length > 0) {
	for (const message of failures) console.error(`  ✗ ${message}`);
	process.exit(1);
}
console.error("  ✓ no axe violations and every interactive item works, in Chromium and WebKit");
