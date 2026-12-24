import assert from "node:assert/strict";
import { test } from "node:test";
import { type Item, markdown, type Proof, rowOf } from "./proof-report.js";

const item: Item = { name: "toggle", props: [{ name: "disabled", type: "boolean" }] };
const options: Proof = { component: "toggle", kind: "options", cases: 2 };
const states: Proof = { component: "toggle", kind: "states", cases: 9, states: 3 };
const off: Proof = { component: "toggle", kind: "off", option: "disabled", cases: 4 };

test("an item is proved only when each of its proofs gave a result", () => {
	assert.equal(rowOf(item, [options, states, off]).verdict, "proved");
	for (const proofs of [[states, off], [options, off], [options, states], [{ ...options, cases: 1 }, states, off]]) {
		const row = rowOf(item, proofs);
		assert.equal(row.verdict, "not proved");
		assert.equal(row.incomplete, true);
	}
});

test("a stated reason is a result, but does not excuse the options", () => {
	const unproved = { ...states, cases: 0, unproved: "keeps state elsewhere" };
	assert.equal(rowOf(item, [options, unproved]).incomplete, false);
	assert.equal(rowOf(item, [options, unproved]).verdict, "not proved");
	assert.equal(rowOf(item, [unproved]).incomplete, true);
});

test("a missing hand-written proof is noticed", () => {
	const rating: Item = { name: "rating" };
	const own: Proof[] = [{ ...options, cases: 1 }, states];
	assert.equal(rowOf(rating, own).incomplete, true);
	assert.equal(rowOf(rating, [...own, { component: "rating", kind: "settings", cases: 5, what: "all" }]).incomplete, false);
});

test("a second result of the same kind is refused, not hidden", () => {
	assert.throws(() => rowOf(item, [options, states, states, off]), /two results for "states"/);
	assert.throws(() => rowOf(item, [options, states, off, off]), /two results for "off disabled"/);
});

test("limits, exceptions and silent options are written down", () => {
	const row = rowOf(item, [{ ...options, silent: ["loud"] }, states, { ...off, depth: 3, accepted: [{ law: "a law", why: "a reason" }] }]);
	assert.equal(row.verdict, "proved up to a limit");
	const notes = row.notes.join("; ");
	for (const text of ["every sequence of up to 3", 'exception to "a law" with `disabled`: a reason', "no visible effect in the demo: loud"]) assert.ok(notes.includes(text), text);
});

test("a failed run says so at the top", () => {
	assert.match(markdown([], true).split("\n")[2] ?? "", /RUN FAILED/);
	assert.doesNotMatch(markdown([], false), /RUN FAILED/);
});
