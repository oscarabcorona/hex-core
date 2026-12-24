import { describe, expect, it } from "vitest";
import { fieldTextSize } from "./field-text-size.js";

describe("fieldTextSize", () => {
	it.each([
		[undefined, "text-base md:text-sm"],
		["sm:text-center", "text-base md:text-sm"],
		["text-lg", ""],
		["text-sm", ""],
		["text-sm/6", ""],
		["sm:text-lg", "text-base"],
		["min-[400px]:text-lg", "text-base"],
		["sm:text-[#333]", "text-base md:text-sm"],
		["leading-7", "text-base md:text-[0.875rem]"],
	])("%s gives %j", (className, expected) => {
		expect(fieldTextSize(className)).toBe(expected);
	});
});
