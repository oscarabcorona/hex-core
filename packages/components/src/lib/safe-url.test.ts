import { describe, expect, it } from "vitest";
import { safeUrl } from "./safe-url.js";

describe("safeUrl", () => {
	it.each([
		"https://example.com/a",
		"http://example.com",
		"mailto:a@example.com",
		"tel:+15551234567",
		"/docs",
		"../up",
		"#section",
		"?tab=1",
		"/a?t=10:30",
	])("keeps %s", (url) => {
		expect(safeUrl(url)).toBe(url);
	});

	it.each([
		"javascript:alert(1)",
		"JavaScript:alert(1)",
		" javascript:alert(1)",
		"java\nscript:alert(1)",
		"\u0001javascript:alert(1)",
		"data:text/html,x",
		"vbscript:x",
		"file:///etc/passwd",
		"blob:https://example.com/x",
		"https://",
	])("rejects %j", (url) => {
		expect(safeUrl(url)).toBeUndefined();
	});

	it("rejects a missing or empty URL", () => {
		expect(safeUrl(undefined)).toBeUndefined();
		expect(safeUrl("")).toBeUndefined();
	});
});
