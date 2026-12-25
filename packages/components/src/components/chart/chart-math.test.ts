import { describe, expect, it } from "vitest";
import {
	arcPath,
	areaPath,
	bandScale,
	barPath,
	fitText,
	labelInterval,
	linePath,
	linearScale,
	niceStep,
	niceTicks,
	placeLabels,
	pieSlices,
	polarPoint,
	stackValues,
	tickFormat,
	valueExtent,
} from "./chart-math.js";

describe("valueExtent", () => {
	it("falls back to 0..1 for empty, non-finite and all-zero input", () => {
		expect(valueExtent([])).toEqual([0, 1]);
		expect(valueExtent([Number.NaN, Number.POSITIVE_INFINITY])).toEqual([0, 1]);
		expect(valueExtent([0, 0])).toEqual([0, 1]);
		expect(valueExtent([0], false)).toEqual([0, 1]);
	});

	it("includes zero unless told otherwise", () => {
		expect(valueExtent([5, 9])).toEqual([0, 9]);
		expect(valueExtent([-5, -9])).toEqual([-9, 0]);
		expect(valueExtent([5, 9], false)).toEqual([5, 9]);
	});

	it("pads around a single distinct value", () => {
		expect(valueExtent([50, 50], false)).toEqual([45, 55]);
		expect(valueExtent([-50], false)).toEqual([-55, -45]);
		expect(valueExtent([50])).toEqual([0, 50]);
	});
});

describe("niceStep and niceTicks", () => {
	it.each([
		[0.03, 0.05],
		[1, 1],
		[1.1, 2],
		[3, 5],
		[7, 10],
		[230, 500],
	])("rounds %d up to %d", (raw, step) => {
		expect(niceStep(raw)).toBe(step);
	});

	it("covers the range with round ticks", () => {
		expect(niceTicks([0, 97])).toMatchObject({ domain: [0, 100], ticks: [0, 20, 40, 60, 80, 100] });
	});

	it("puts a tick on zero when the range crosses it", () => {
		const { ticks, domain } = niceTicks([-37, 82]);
		expect(ticks).toContain(0);
		expect(domain[0]).toBeLessThanOrEqual(-37);
		expect(domain[1]).toBeGreaterThanOrEqual(82);
	});

	it("has no floating-point noise or negative zero", () => {
		expect(niceTicks([0, 0.3], 3).ticks).toEqual([0, 0.1, 0.2, 0.3]);
		expect(niceTicks([-1, 0], 2).ticks.every((tick) => !Object.is(tick, -0))).toBe(true);
	});
});

describe("linearScale", () => {
	it("maps both directions and centers a range of zero width", () => {
		expect(linearScale([0, 10], [100, 0])(2.5)).toBe(75);
		expect(linearScale([-10, 10], [0, 100])(0)).toBe(50);
		expect(linearScale([5, 5], [0, 100])(5)).toBe(50);
	});
});

describe("bandScale", () => {
	it("splits the length and finds the band under a coordinate", () => {
		const bands = bandScale(4, 20, 200);
		expect([bands.step, bands.start(1), bands.center(0)]).toEqual([50, 70, 45]);
		expect([-5, 20, 69, 70, 999].map(bands.indexAt)).toEqual([0, 0, 0, 1, 3]);
	});

	it("handles one category and none", () => {
		expect(bandScale(1, 0, 100).center(0)).toBe(50);
		expect(bandScale(0, 0, 100).indexAt(10)).toBe(-1);
	});
});

describe("stackValues", () => {
	it("stacks positives up and negatives down", () => {
		expect(stackValues([10, -4, 5, -6])).toEqual([
			{ from: 0, to: 10 },
			{ from: 0, to: -4 },
			{ from: 10, to: 15 },
			{ from: -4, to: -10 },
		]);
	});

	it("keeps gaps and zeros, and accepts nothing", () => {
		expect(stackValues([3, null, 0, 2])).toEqual([
			{ from: 0, to: 3 },
			null,
			{ from: 3, to: 3 },
			{ from: 3, to: 5 },
		]);
		expect(stackValues([])).toEqual([]);
	});
});

describe("paths", () => {
	it("breaks a line at a missing point", () => {
		const points = [{ x: 0, y: 1 }, { x: 1, y: 2 }, null, { x: 3, y: 4 }];
		expect(linePath(points)).toBe("M0 1L1 2M3 4");
		expect(linePath([])).toBe("");
	});

	it("closes each run of an area and skips a lone point", () => {
		const base = [0, 1, 2, 3].map((x) => ({ x, y: 9 }));
		const top = [{ x: 0, y: 1 }, { x: 1, y: 2 }, null, { x: 3, y: 4 }];
		expect(areaPath(top, base)).toBe("M0 1L1 2L1 9L0 9Z");
	});

	it("rounds only the far end of a bar, in all four directions", () => {
		expect(barPath(100, 40, 10, 20, 4, false)).toBe("M10 100L10 44Q10 40 14 40L26 40Q30 40 30 44L30 100Z");
		expect(barPath(0, 60, 10, 20, 4, true)).toBe("M0 10L56 10Q60 10 60 14L60 26Q60 30 56 30L0 30Z");
		expect(barPath(40, 100, 10, 20, 4, false)).toContain("L10 96Q10 100");
		expect(barPath(60, 0, 10, 20, 4, true)).toContain("L4 10Q0 10");
	});

	it("shrinks the radius of a bar shorter than it", () => {
		expect(barPath(10, 8, 0, 20, 4, false)).toBe("M0 10L0 10Q0 8 2 8L18 8Q20 8 20 10L20 10Z");
	});
});

describe("pie math", () => {
	it("shares the circle and skips values without area", () => {
		const slices = pieSlices([1, 0, -5, null, 3]);
		expect(slices.map(({ index, fraction }) => [index, fraction])).toEqual([
			[0, 0.25],
			[4, 0.75],
		]);
		expect(slices[0]?.start).toBe(0);
		expect(slices[1]?.end).toBeCloseTo(Math.PI * 2);
	});

	it("returns nothing for empty, zero and negative input", () => {
		expect(pieSlices([])).toEqual([]);
		expect(pieSlices([0, 0])).toEqual([]);
		expect(pieSlices([-1])).toEqual([]);
	});

	it("measures angles clockwise from the top", () => {
		expect(polarPoint(50, 10, 0)).toEqual({ x: 50, y: 40 });
		expect(polarPoint(50, 10, Math.PI / 2)).toEqual({ x: 60, y: 50 });
	});

	it("draws a full circle as two arcs, and as four with a hole", () => {
		expect(arcPath(50, 0, 40, 0, Math.PI * 2).match(/A/g)).toHaveLength(2);
		expect(arcPath(50, 20, 40, 0, Math.PI * 2).match(/A/g)).toHaveLength(4);
	});

	it("sets the large-arc flag past half a turn", () => {
		expect(arcPath(50, 0, 40, 0, Math.PI * 0.9)).toContain("A40 40 0 0 1");
		expect(arcPath(50, 0, 40, 0, Math.PI * 1.1)).toContain("A40 40 0 1 1");
	});
});

describe("labels", () => {
	it("shortens text only when it does not fit", () => {
		expect(fitText("Jan", 100, 12)).toBe("Jan");
		expect(fitText("Northern region", 60, 12)).toBe("Norther…");
	});

	it("skips labels as space runs out", () => {
		expect(labelInterval(20, 40)).toBe(1);
		expect(labelInterval(40, 40)).toBe(2);
		expect(labelInterval(40, 0)).toBe(1);
	});

	it.each([
		[[0, 100], {}, 20, "20"],
		[[0, 0.3], {}, 0.1, "0.1"],
		[[0, 40_000], {}, 20_000, "20K"],
		[[0, 1], { style: "percent" }, 0.2, "20%"],
		[[0, 90], { style: "currency", currency: "USD" }, 20, "$20"],
	] as const)("formats ticks of %j with %j", (extent, base, value, expected) => {
		const options = tickFormat(niceTicks(extent), base);
		expect(new Intl.NumberFormat("en-US", options).format(value)).toBe(expected);
	});
});

describe("nearly equal values", () => {
	const scale = (...values: number[]) => niceTicks(valueExtent(values, false));

	it.each([
		[[0.3, 0.1 + 0.2]],
		[[24.75066557454998, 24.75066557455026]],
		[[1766500000001, 1766500000005]],
		[[-0.3, -(0.1 + 0.2)]],
	])("gives a few distinct ticks around %j", (values) => {
		const { ticks, domain } = scale(...values);
		expect(ticks.length).toBeGreaterThan(1);
		expect(ticks.length).toBeLessThan(15);
		expect(new Set(ticks).size).toBe(ticks.length);
		expect(domain[0]).toBeLessThanOrEqual(Math.min(...values));
		expect(domain[1]).toBeGreaterThanOrEqual(Math.max(...values));
	});

	it("still tells apart times a few milliseconds apart", () => {
		expect(scale(1766500000001, 1766500000005).ticks).toEqual([
			1766500000001, 1766500000002, 1766500000003, 1766500000004, 1766500000005,
		]);
	});
});

describe("compact tick labels", () => {
	it.each([
		[[0, 2000], { notation: "compact" }, ["0", "500", "1K", "1.5K", "2K"]],
		[[0, 0.004], { notation: "compact" }, ["0", "0.001", "0.002", "0.003", "0.004"]],
		[
			[0, 1500],
			{ notation: "compact", style: "currency", currency: "USD" },
			["$0", "$500", "$1K", "$1.5K"],
		],
	] as const)("labels %j with %j", (extent, base, expected) => {
		const scale = niceTicks(extent);
		const { format } = new Intl.NumberFormat("en-US", tickFormat(scale, base));
		expect(scale.ticks.map((tick) => format(tick))).toEqual(expected);
	});
});

describe("placeLabels", () => {
	const label = (index: number, at: number, width = 40) => ({ index, at, width });

	it("centers labels that have room", () => {
		expect(placeLabels([label(0, 50), label(1, 100)], 200).map(({ left }) => left)).toEqual([30, 80]);
	});

	it("turns the ends inward and drops labels that get too close", () => {
		const placed = placeLabels([label(0, 5), label(1, 55), label(2, 105), label(3, 160), label(4, 195)], 200);
		expect(placed.map(({ index, left }) => [index, left])).toEqual([
			[0, 0],
			[2, 85],
			[3, 140],
		]);
	});
});
