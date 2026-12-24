import { describe, expect, it } from "vitest";
import { fitCount } from "./overflow-list-fit.js";

describe("fitCount", () => {
	it("shows everything when it fits exactly, without room for the button", () => {
		expect(fitCount([50, 50], 110, 10, 30)).toBe(2);
	});

	it("leaves room for the button and its gap once something is hidden", () => {
		expect(fitCount([50, 50, 50], 140, 0, 30)).toBe(2);
		expect(fitCount([50, 50, 50], 140, 10, 30)).toBe(2 - 1);
	});

	it("shows nothing but the button when the first item is too wide", () => {
		expect(fitCount([200, 10], 100, 0, 30)).toBe(0);
	});

	it("keeps order: a narrow item after a wide one does not jump ahead", () => {
		expect(fitCount([40, 200, 10], 100, 0, 30)).toBe(1);
	});

	it("handles an empty list", () => {
		expect(fitCount([], 100, 8, 30)).toBe(0);
	});
});
