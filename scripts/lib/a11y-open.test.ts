import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Browser, chromium } from "playwright";
import { scanOpenStates } from "./a11y-open.js";

let browser: Browser;
before(async () => {
	browser = await chromium.launch();
});
after(() => browser.close());

/** A demo with a working menu, a dead trigger, a disabled one and a collapsible. */
const DEMO = `
<div id="demo">
	<button aria-haspopup="menu" aria-expanded="false" aria-controls="menu">Actions</button>
	<button aria-haspopup="dialog" aria-expanded="false">Dead</button>
	<button aria-haspopup="dialog" aria-expanded="false" disabled>Off</button>
	<button aria-expanded="false" aria-controls="more">More</button>
</div>
<div id="menu" role="menu" hidden>Items</div>
<div id="more" hidden>Details</div>
<script>
	const set = (b, open) => {
		b.setAttribute("aria-expanded", String(open));
		document.getElementById(b.getAttribute("aria-controls")).hidden = !open;
	};
	for (const b of document.querySelectorAll("[aria-controls]"))
		b.addEventListener("click", () => set(b, b.getAttribute("aria-expanded") === "false"));
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") set(document.querySelector("[aria-haspopup=menu]"), false);
	});
</script>`;

test("each popup is scanned while open, closed again, and dead triggers are listed", async () => {
	const page = await browser.newPage();
	await page.setContent(DEMO);
	const scanned: string[] = [];
	const { opened, unopened } = await scanOpenStates(page, page.locator("#demo"), async (popup) => {
		scanned.push(popup ?? "page");
		return page.locator(popup ?? "body").isVisible();
	});
	assert.deepEqual(scanned, ['[id="menu"]', '[id="more"]']);
	assert.deepEqual(opened, [
		{ trigger: "Actions", result: true },
		{ trigger: "More", result: true },
	]);
	assert.deepEqual(unopened, ["Dead"]);
	assert.equal(await page.locator("[aria-expanded=true]").count(), 0);
	await page.close();
});
