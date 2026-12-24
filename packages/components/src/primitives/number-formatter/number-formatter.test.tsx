import { render, screen } from "@testing-library/react";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type FormatNumberOptions, NumberFormatter, formatNumber } from "./number-formatter.js";

const NBSP = "\u00a0";

describe("formatNumber", () => {
	it.each<[number, FormatNumberOptions, string]>([
		[1234567.891, {}, "1,234,567.891"],
		[1234.5, { format: "currency" }, "$1,234.50"],
		[1249.5, { format: "currency", currency: "EUR", locale: "de-DE" }, `1.249,50${NBSP}€`],
		[0.256, { format: "percent", maximumFractionDigits: 1 }, "25.6%"],
		[1234567, { format: "compact" }, "1.2M"],
		[12, { format: "unit", unit: "kilometer" }, "12 km"],
		[12, { format: "unit", unit: "kilometer", unitDisplay: "long" }, "12 kilometers"],
		[12, { format: "unit" }, "12"],
		[0.05, { format: "percent", signDisplay: "exceptZero" }, "+5%"],
		[3, { minimumFractionDigits: 2 }, "3.00"],
	])("formats %d with %o as %s", (value, options, expected) => {
		expect(formatNumber(value, options)).toBe(expected);
	});

	it.each<[number, boolean, string]>([
		[0, false, "0 bytes"],
		[1, false, "1 byte"],
		[999, false, "999 bytes"],
		[1000, false, "1 kB"],
		[1536000, false, "1.5 MB"],
		[999_999, false, "1 MB"],
		[-2500, false, "-2.5 kB"],
		[1023, true, `1,023${NBSP}B`],
		[1536, true, `1.5${NBSP}KiB`],
		[1024 ** 5 * 5000, true, `5,000${NBSP}PiB`],
	])("scales %d bytes (binary: %s) to %s", (value, binary, expected) => {
		expect(formatNumber(value, { format: "bytes", binary })).toBe(expected);
	});

	it("keeps the digits of a bigint", () => {
		expect(formatNumber(9007199254740993n)).toBe("9,007,199,254,740,993");
	});

	it("never emits a narrow no-break space, which differs between engines", () => {
		const text = formatNumber(1234567, { locale: "fr-FR" });
		expect(text).toBe(`1${NBSP}234${NBSP}567`);
	});
});

describe("NumberFormatter", () => {
	it("shows the formatted text and keeps the raw value", () => {
		render(<NumberFormatter value={1234.5} format="currency" />);
		const element = screen.getByText("$1,234.50");
		expect(element.tagName).toBe("DATA");
		expect(element).toHaveAttribute("value", "1234.5");
	});

	it("renders the same markup on the server and the client", () => {
		const element = <NumberFormatter value={1234567.8} format="currency" currency="CHF" locale="de-CH" />;
		const { container } = render(element);
		const server = document.createElement("div");
		server.innerHTML = renderToString(element);
		expect(server.innerHTML).toBe(container.innerHTML);
	});

	it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY])("shows the fallback for %s", (value) => {
		render(<NumberFormatter value={value} fallback="Not available" />);
		expect(screen.getByText("Not available")).toHaveAttribute("value", "");
	});

	it("shows zero rather than the fallback", () => {
		render(<NumberFormatter value={0} fallback="Not available" />);
		expect(screen.getByText("0")).toBeInTheDocument();
	});

	it("passes the ref and class name", () => {
		const ref = React.createRef<HTMLDataElement>();
		render(<NumberFormatter ref={ref} value={1} className="font-bold" />);
		expect(ref.current).toHaveClass("font-bold");
	});
});
