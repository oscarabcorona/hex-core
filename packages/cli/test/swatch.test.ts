import { afterEach, describe, expect, it, vi } from "vitest";
import { swatch } from "../src/lib/swatch.js";

// Swatches only render in a color terminal. vitest.config.ts sets NO_COLOR
// and the test run has no TTY, so turn both on here: plain (uncolored)
// picocolors with `isColorSupported` forced true keeps the expected strings
// free of dim codes while still taking the swatch path.
vi.mock("picocolors", async (importOriginal) => {
	const { default: pc } = await importOriginal<typeof import("picocolors")>();
	return { default: { ...pc.createColors(false), isColorSupported: true } };
});

/**
 * The 24-bit background escape a swatch cell carries.
 * @param r - Red, 0–255
 * @param g - Green, 0–255
 * @param b - Blue, 0–255
 * @returns The cell as `swatch` renders it
 */
const cell = (r: number, g: number, b: number): string => `\x1b[48;2;${r};${g};${b}m  \x1b[0m`;

describe("swatch", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("paints the token's own color", () => {
		vi.stubEnv("NO_COLOR", "");
		expect(swatch("0 100% 50%")).toBe(`${cell(255, 0, 0)} 0 100% 50%`);
		expect(swatch("240 100% 50%")).toBe(`${cell(0, 0, 255)} 240 100% 50%`);
		expect(swatch("120 100% 25%")).toBe(`${cell(0, 128, 0)} 120 100% 25%`);
		expect(swatch("0 0% 100%")).toBe(`${cell(255, 255, 255)} 0 0% 100%`);
	});

	it("falls back to text when color is off or the value is invalid", () => {
		vi.stubEnv("NO_COLOR", "1");
		expect(swatch("0 100% 50%", "primary")).toBe("primary: 0 100% 50% (swatch unavailable)");
		vi.stubEnv("NO_COLOR", "");
		expect(swatch("not a color", "primary")).toBe("primary: not a color (swatch unavailable)");
	});
});
