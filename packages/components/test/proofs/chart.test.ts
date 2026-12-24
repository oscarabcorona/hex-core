// @vitest-environment node
import { fileURLToPath } from "node:url";
import { init } from "z3-solver";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { record } from "./record.js";
import { type Num, SymbolicModule, type Truth, type Value } from "./symbolic.js";

/**
 * Laws of the chart math, for every input in the stated range at once.
 *
 * Assumes exact arithmetic. JavaScript rounds to about 16 digits, so a law
 * can be off by that much, far less than a pixel. Rounding that the source
 * does on purpose (`clean`) is not assumed exact: see `clean` below.
 */

const { Context } = await init();
const z3 = Context("proof");
const FILE = fileURLToPath(new URL("../../src/components/chart/chart-math.ts", import.meta.url));

/** Facts about modeled functions, added as they are called. */
let facts: Truth[] = [];
let fresh = 0;

const real = (name: string): Num => z3.Real.const(name);
const isNumber = (value: Value): Num => {
	if (!z3.isArith(value)) throw new Error("The function did not return a number");
	return value;
};
const asValue = (term: unknown): Value => (z3.isArith(term) ? term : undefined);
const field = (value: Value, name: string): Value => {
	if (typeof value === "object" && "field" in value) return value.field(name);
	throw new Error("The function did not return an object");
};

/**
 * `clean` keeps 12 or 15 significant digits. All that is assumed is that it
 * moves a number by at most one part in 10^11, and leaves zero alone.
 * @param input - The value given
 */
const clean = (input: Value): Value => {
	const value = isNumber(input);
	const result = real(`clean${(fresh += 1)}`);
	const slack = z3.If(value.lt(0), value.neg(), value).div(z3.Real.val("100000000000"));
	facts.push(z3.And(result.ge(value.sub(slack)), result.le(value.add(slack))));
	return result;
};

const math = new SymbolicModule(z3, FILE, { clean });
let proved = 0;

/**
 * Prove a law by asking the solver for an input that breaks it.
 * @param law - What must hold
 * @param given - What the inputs may be
 */
async function prove(law: Truth, ...given: Truth[]): Promise<void> {
	// A fresh solver for each question: asking a second one of the same solver
	// puts it in a mode that gives up on multiplication.
	const ask = async (...claims: Truth[]) => {
		const solver = new z3.Solver();
		solver.set("timeout", 60_000);
		solver.add(...given, ...facts, ...claims);
		return { solver, answer: await solver.check() };
	};
	// Rules that contradict each other would prove anything.
	expect((await ask()).answer, "some input is allowed").toBe("sat");
	const { solver, answer } = await ask(z3.Not(law));
	expect(answer, answer === "sat" ? `Broken by ${solver.model().sexpr()}` : solver.reasonUnknown()).toBe("unsat");
	proved += 1;
	facts = [];
}

beforeAll(() => {
	facts = [];
});
let failed = false;
beforeEach(({ onTestFailed }) => {
	onTestFailed(() => {
		failed = true;
	});
});
afterAll(() => {
	if (!failed) record({ component: "chart", kind: "solver", cases: proved, what: "scales, pointer and labels of its axes" });
});

describe("chart: laws hold for every input", { timeout: 130_000 }, () => {
	const [min, max, value, other, from, to] = ["min", "max", "value", "other", "from", "to"].map(real) as [Num, Num, Num, Num, Num, Num];

	it("a value inside the axis is drawn inside the plot", async () => {
		const scale = math.call("linearScale", [min, max], [from, to]);
		if (typeof scale !== "function") throw new Error("not a function");
		const at = isNumber(scale(value));
		await prove(z3.And(at.ge(from), at.le(to)), min.lt(max), from.lt(to), value.ge(min), value.le(max));
	});

	it("a larger value is never drawn before a smaller one", async () => {
		const scale = math.call("linearScale", [min, max], [from, to]);
		if (typeof scale !== "function") throw new Error("not a function");
		await prove(isNumber(scale(value)).lt(isNumber(scale(other))), min.lt(max), from.lt(to), value.lt(other));
	});

	it("the ends of the axis land on the ends of the plot", async () => {
		const scale = math.call("linearScale", [min, max], [from, to]);
		if (typeof scale !== "function") throw new Error("not a function");
		await prove(z3.And(isNumber(scale(min)).eq(from), isNumber(scale(max)).eq(to)), min.neq(max));
	});

	it("the pointer always finds a category that exists", async () => {
		const count = z3.Int.const("count");
		const bands = math.call("bandScale", z3.ToReal(count), from, value);
		const indexAt = field(bands, "indexAt");
		if (typeof indexAt !== "function") throw new Error("not a function");
		const index = isNumber(indexAt(other));
		await prove(z3.And(index.ge(0), index.le(z3.ToReal(count).sub(1))), count.ge(1), value.gt(0));
	});

	it("the middle of a category is found as that category", async () => {
		const [count, wanted] = [real("count"), real("wanted")];
		const bands = math.call("bandScale", count, from, value);
		const [indexAt, center] = [field(bands, "indexAt"), field(bands, "center")];
		if (typeof indexAt !== "function" || typeof center !== "function") throw new Error("not a function");
		const step = isNumber(field(bands, "step"));
		const middle = isNumber(center(wanted));
		const inBands = middle.sub(from).div(step);
		const half = z3.Real.val("0.5");

		// Two smaller laws first: bands have a width, and the middle is half a band in.
		await prove(step.gt(0), count.ge(1), value.gt(0));
		await prove(inBands.eq(wanted.add(half)), count.ge(1), value.gt(0));

		// They let the solver treat both as plain numbers here.
		const [width, position] = [real("width"), real("position")];
		const found = isNumber(asValue(z3.substitute(isNumber(indexAt(middle)), [inBands, position], [step, width])));
		await prove(
			found.eq(wanted),
			width.gt(0),
			position.eq(wanted.add(half)),
			count.eq(z3.ToReal(z3.Int.const("wholeCount"))),
			wanted.eq(z3.ToReal(z3.Int.const("wholeWanted"))),
			wanted.ge(0),
			wanted.le(count.sub(1)),
		);
	});

	it("axis labels never overlap", async () => {
		// Any label can be measured in steps: with its gap it takes `steps * step`.
		const [steps, step, gap] = [real("steps"), real("step"), real("gap")];
		const every = isNumber(math.call("labelInterval", steps.mul(step).sub(gap), step, gap));
		await prove(z3.And(every.ge(1), every.ge(steps)), step.gt(0), gap.ge(0), steps.mul(step).ge(gap));
	});
});
