import assert from "node:assert/strict";
import { test } from "node:test";
import { type Item, markdown, parseProof, type Proof, rowOf } from "./proof-report.js";

const item: Item = { name: "toggle", props: [{ name: "disabled", type: "boolean" }] };
const options: Proof = { component: "toggle", kind: "options", cases: 2 };
const examples: Proof = { component: "toggle", kind: "examples", cases: 2, total: 2 };
const states: Proof = { component: "toggle", kind: "states", cases: 9, states: 3 };
const off: Proof = { component: "toggle", kind: "off", option: "disabled", cases: 4 };

test("an item is proved only when each of its proofs gave a result", () => {
	assert.equal(rowOf(item, [options, examples, states, off]).verdict, "proved");
	for (const proofs of [[examples, states, off], [options, examples, off], [options, examples, states], [options, states, off], [{ ...options, cases: 1 }, examples, states, off]]) {
		const row = rowOf(item, proofs);
		assert.equal(row.verdict, "not proved");
		assert.equal(row.incomplete, true);
	}
});

test("a stated reason is a result, but does not excuse the options", () => {
	const unproved = { ...states, cases: 0, unproved: "keeps state elsewhere" };
	assert.equal(rowOf(item, [options, examples, unproved]).incomplete, false);
	assert.equal(rowOf(item, [options, examples, unproved]).verdict, "not proved");
	assert.equal(rowOf(item, [examples, unproved]).incomplete, true);
});

test("a missing hand-written proof is noticed", () => {
	const rating: Item = { name: "rating" };
	const own: Proof[] = [{ ...options, cases: 1 }, examples, states];
	assert.equal(rowOf(rating, own).incomplete, true);
	assert.equal(rowOf(rating, [...own, { component: "rating", kind: "settings", cases: 5, what: "all" }]).incomplete, false);
});

test("one of several hand-written results is not all of them", () => {
	const own: Proof[] = [{ ...options, cases: 1 }, examples, states];
	const result = (what: string): Proof => ({ component: "color-picker", kind: "inputs", cases: 5, what });
	assert.equal(rowOf({ name: "color-picker" }, [...own, result("a")]).incomplete, true);
	assert.equal(rowOf({ name: "color-picker" }, [...own, result("a"), result("b"), result("c")]).incomplete, false);
});

test("examples that can't run alone are a limit", () => {
	assert.equal(rowOf(item, [options, { ...examples, cases: 1 }, states, off]).verdict, "proved up to a limit");
});

test("a record with an unknown field or kind is refused", () => {
	assert.deepEqual(parseProof(JSON.stringify(states)), states);
	for (const wrong of [{ ...states, dept: 3 }, { ...states, kind: "state" }, { ...states, depth: "3" }, { kind: "states", cases: 1 }]) {
		assert.throws(() => parseProof(JSON.stringify(wrong)), /does not know/);
	}
});

test("a second result of the same kind is refused, not hidden", () => {
	assert.throws(() => rowOf(item, [options, states, states, off]), /two results for "states"/);
	assert.throws(() => rowOf(item, [options, states, off, off]), /two results for "off disabled"/);
});

test("limits, exceptions and silent options are written down", () => {
	const row = rowOf(item, [{ ...options, silent: ["loud"] }, examples, states, { ...off, depth: 3, accepted: [{ law: "a law", why: "a reason" }] }]);
	assert.equal(row.verdict, "proved up to a limit");
	const notes = row.notes.join("; ");
	for (const text of ["every sequence of up to 3", 'exception to "a law" with `disabled`: a reason', "no visible effect in the demo: loud"]) assert.ok(notes.includes(text), text);
});

test("a failed run says so at the top", () => {
	assert.match(markdown([], true).split("\n")[2] ?? "", /RUN FAILED/);
	assert.doesNotMatch(markdown([], false), /RUN FAILED/);
});
