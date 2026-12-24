import { describe, expect, it } from "vitest";
import { DEFAULT_ALIASES, renderRegistrySource } from "../src/lib/rewrite-imports.js";

const SOURCE = 'import { cn } from "../../lib/utils.js";\ncn("focus-visible:outline-hidden outline-none");\n';

describe("renderRegistrySource", () => {
	it("uses the Tailwind 3 name for a hidden outline in a v3 project", () => {
		const out = renderRegistrySource(SOURCE, DEFAULT_ALIASES, "v3");
		expect(out).toContain('cn("focus-visible:outline-none outline-none")');
		expect(out).toContain('from "@/lib/utils"');
	});

	it("writes a plain duration in a v3 project, where a variable is ambiguous", () => {
		const out = renderRegistrySource(
			'"a duration-[var(--x,200ms)] data-[state=open]:duration-[var(--y,300ms)] duration-[var(--z,120ms)] duration-500"',
			DEFAULT_ALIASES,
			"v3",
		);
		expect(out).toBe('"a duration-200 data-[state=open]:duration-300 duration-100 duration-500"');
	});

	it.each(["v4", "missing"] as const)("keeps the class as shipped when Tailwind is %s", (version) => {
		expect(renderRegistrySource(SOURCE, DEFAULT_ALIASES, version)).toContain("focus-visible:outline-hidden");
	});
});
