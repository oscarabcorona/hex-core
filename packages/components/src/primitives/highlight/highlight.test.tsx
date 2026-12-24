import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Highlight } from "./highlight.js";

/**
 * Render and return the marked strings, checking that no text was lost.
 * @returns The marked strings, in order
 */
function marksIn(text: string, query: string | string[], caseSensitive = false): string[] {
	const { container } = render(
		<Highlight query={query} caseSensitive={caseSensitive}>
			{text}
		</Highlight>,
	);
	expect(container.textContent).toBe(text);
	return [...container.querySelectorAll("mark")].map((mark) => mark.textContent ?? "");
}

describe("Highlight", () => {
	it("marks every match and keeps the original letter case", () => {
		expect(marksIn("Invoice 204 replaces the invoice", "INVOICE")).toEqual(["Invoice", "invoice"]);
	});

	it("can match letter case exactly", () => {
		expect(marksIn("Invoice and invoice", "invoice", true)).toEqual(["invoice"]);
	});

	it("marks several terms", () => {
		expect(marksIn("Press any key", ["key", "press"])).toEqual(["Press", "key"]);
	});

	it.each([
		["C++ (beta)", "C++", "C++"],
		["C++ (beta)", "(beta)", "(beta)"],
		["cost: $5.00 or 5x00", "5.00", "5.00"],
		["a\\b [c] {d} ^e |f| g? h* i/j-k", "[c] {d} ^e |f| g? h* i/j-k", "[c] {d} ^e |f| g? h* i/j-k"],
		["a\\b", "\\", "\\"],
	])("treats symbols in %j as text when looking for %j", (text, query, expected) => {
		expect(marksIn(text, query)).toEqual([expected]);
	});

	it("joins overlapping matches", () => {
		expect(marksIn("xabcx", ["ab", "bc"])).toEqual(["abc"]);
		expect(marksIn("reading", ["read", "reading"])).toEqual(["reading"]);
	});

	it("marks nothing for blank or absent terms", () => {
		expect(marksIn("Some text", ["", "  "])).toEqual([]);
		expect(marksIn("Some text", [])).toEqual([]);
		expect(marksIn("Some text", "zzz")).toEqual([]);
		expect(marksIn("", "a")).toEqual([]);
	});

	it("handles accents and emoji without splitting them", () => {
		expect(marksIn("ÉCOLE 👍🏽 ok", ["école", "👍"])).toEqual(["ÉCOLE", "👍"]);
	});

	it("passes the ref and both class names", () => {
		const ref = React.createRef<HTMLSpanElement>();
		render(<Highlight ref={ref} query="b" className="outer" markClassName="inner">abc</Highlight>);
		expect(ref.current).toHaveClass("outer");
		expect(screen.getByText("b")).toHaveClass("inner");
	});

	it("keeps a long match whole when a shorter one starts inside it", () => {
		expect(marksIn("abcdef x", ["abcdef", "bc", "ef", "x"])).toEqual(["abcdef", "x"]);
		expect(marksIn("abab", "ab")).toEqual(["abab"]);
	});
});
