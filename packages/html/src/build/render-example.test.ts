import { describe, expect, it } from "vitest";
import * as hex from "@hex-core/components";
import { findInertWidgets, findReactLeaks, renderExample } from "./render-example.js";
import { assertExpectedSkips } from "./static-items.js";

describe("renderExample", () => {
	it("renders a component example to formatted markup with no React left in it", async () => {
		const result = await renderExample('import { Badge } from "@hex-core/components";\n\n<Badge>New</Badge>', hex);
		expect(result.kind).toBe("ok");
		if (result.kind !== "ok") return;
		expect(result.html).toMatch(/^<div[\s\S]*>\s*New\s*<\/div>$/);
		expect(findReactLeaks(result.html)).toEqual([]);
	});

	it("keeps statements before the markup", async () => {
		const result = await renderExample('const label = "Two";\n<Badge>{label}</Badge>', hex);
		expect(result.kind === "ok" && result.html.includes("Two")).toBe(true);
	});

	it("reports an example that needs reader data instead of failing", async () => {
		expect(await renderExample("<Badge>{count}</Badge>", hex)).toEqual({
			kind: "needs-data",
			reason: "count is not defined",
		});
	});

	it("treats a (...) elision as reader code", async () => {
		const result = await renderExample("<div>{items.map(...)}</div>", hex);
		expect(result.kind).toBe("needs-data");
	});

	it("writes & literally inside class attributes so Tailwind can read it", async () => {
		const result = await renderExample('<span className="[&_svg]:size-4">x</span>', hex);
		expect(result.kind === "ok" && result.html).toContain('class="[&_svg]:size-4"');
	});

	it("writes > and ' literally inside class attributes too", async () => {
		const result = await renderExample(`<span className="[&>svg]:size-4 before:content-['']">x</span>`, hex);
		expect(result.kind === "ok" && result.html).toContain(`class="[&>svg]:size-4 before:content-['']"`);
	});

	it.each(["<Switch />", "<Checkbox />", "<Slider defaultValue={[1]} />", '<RadioGroup name="size" />'])(
		"leaves out an example whose control needs React: %s",
		async (code) => {
			expect((await renderExample(code, hex)).kind).toBe("needs-port");
		},
	);

	it("fails on an error inside a Suspense boundary, which React does not throw", async () => {
		const Broken = async () => Promise.reject(new TypeError("lost"));
		await expect(renderExample("<React.Suspense fallback={null}><Broken /></React.Suspense>", { Broken })).rejects.toThrow("lost");
	});

	it("fails on any other error", async () => {
		await expect(renderExample("<Badge>{(() => { throw new TypeError('boom'); })()}</Badge>", hex)).rejects.toThrow("boom");
	});
});

describe("findReactLeaks", () => {
	it("flags event handlers, hydration markers and scripts", () => {
		expect(findReactLeaks('<button onclick="x()">')).toHaveLength(1);
		expect(findReactLeaks("<!--$--><div></div><!--/$-->")).toHaveLength(1);
		expect(findReactLeaks("<script>x</script>")).toHaveLength(1);
		expect(findReactLeaks('<button popovertarget="m">')).toEqual([]);
	});
});

describe("findInertWidgets", () => {
	it("accepts a native input with a widget role and flags anything else", () => {
		expect(findInertWidgets('<input type="checkbox" role="switch">')).toEqual([]);
		expect(findInertWidgets('<button class="[&>svg]:size-4" role="switch">')).toHaveLength(1);
		expect(findInertWidgets('<div data-radix-collection-item="">')).toHaveLength(1);
		expect(findInertWidgets('<button aria-haspopup="dialog" aria-expanded="false">')).toHaveLength(1);
	});
});

describe("assertExpectedSkips", () => {
	const skipped = [{ item: "badge", example: "Basic", reason: "Badge is not defined" }];

	it("passes when the skips are the pinned ones", () => {
		expect(() => assertExpectedSkips(skipped, new Set(["badge/Basic"]))).not.toThrow();
	});

	it("fails on a new skip, with the reason, and on one that renders again", () => {
		expect(() => assertExpectedSkips(skipped, new Set())).toThrow("badge/Basic no longer renders: Badge is not defined");
		expect(() => assertExpectedSkips([], new Set(["badge/Basic"]))).toThrow("badge/Basic is listed as skipped but was not");
	});
});
