import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { encode } from "uqr";
import { describe, expect, it } from "vitest";
import { QrCode } from "./qr-code.js";

const URL_VALUE = "https://example.com/join";

/**
 * Paint the rendered path back into a grid, to compare with the encoder.
 * @param root - The rendered code
 * @returns The set of dark cells as "x,y", and the side of the canvas
 */
function readModules(root: HTMLElement): { dark: Set<string>; side: number } {
	const dark = new Set<string>();
	const path = root.querySelector("path")?.getAttribute("d") ?? "";
	for (const [, x, y, width] of path.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
		for (let i = 0; i < Number(width); i++) dark.add(`${Number(x) + i},${y}`);
	}
	const viewBox = root.querySelector("svg")?.getAttribute("viewBox") ?? "";
	return { dark, side: Number(viewBox.split(" ")[2]) };
}

describe("QrCode", () => {
	it("draws exactly the modules the encoder returns, inside a 4-module quiet zone", () => {
		render(<QrCode value={URL_VALUE} label="Join" />);
		const { dark, side } = readModules(screen.getByRole("img", { name: "Join" }));
		const expected = new Set<string>();
		const code = encode(URL_VALUE, { ecc: "M", border: 0, boostEcc: true });
		code.data.forEach((row, y) =>
			row.forEach((on, x) => {
				if (on) expected.add(`${x + 4},${y + 4}`);
			}),
		);
		expect(side).toBe(code.size + 8);
		expect(dark).toEqual(expected);
	});

	it("honors the level and the quiet zone", () => {
		render(<QrCode value={URL_VALUE} level="H" quietZone={2} />);
		const root = screen.getByRole("img", { name: "QR code" });
		expect(root).toHaveAttribute("data-level", "H");
		expect(readModules(root).side).toBe(encode(URL_VALUE, { ecc: "H", border: 0 }).size + 4);
	});

	it("forces level H and clears the center for a logo", () => {
		render(<QrCode value={URL_VALUE} level="L" logo={<span data-testid="logo" />} />);
		const root = screen.getByRole("img");
		expect(root).toHaveAttribute("data-level", "H");
		expect(root).toContainElement(screen.getByTestId("logo"));
		const { dark, side } = readModules(root);
		const center = (side - 1) / 2;
		for (let dx = -2; dx <= 2; dx++) {
			for (let dy = -2; dy <= 2; dy++) expect(dark.has(`${center + dx},${center + dy}`)).toBe(false);
		}
		// Finder patterns stay intact.
		expect(dark.has("4,4")).toBe(true);
	});

	it("keeps the cleared area well inside what level H can restore", () => {
		render(<QrCode value={URL_VALUE} logo={<i />} />);
		const { dark } = readModules(screen.getByRole("img"));
		const code = encode(URL_VALUE, { ecc: "H", border: 0, boostEcc: true });
		const lost = code.data.flat().filter(Boolean).length - dark.size;
		expect(lost).toBeGreaterThan(0);
		expect(lost / code.size ** 2).toBeLessThan(0.08);
	});

	it("shows the error text for empty and oversized values instead of throwing", () => {
		const { rerender } = render(<QrCode value="" errorText="No code" />);
		expect(screen.getByText("No code")).toBeInTheDocument();
		expect(screen.queryByRole("img")).not.toBeInTheDocument();
		rerender(<QrCode value={"x".repeat(5000)} errorText="Too long" />);
		expect(screen.getByText("Too long")).toBeInTheDocument();
	});

	it("renders on the server and forwards ref, size and className", () => {
		expect(renderToString(<QrCode value="a" />)).toContain("<path");
		const ref = createRef<HTMLDivElement>();
		render(<QrCode value="a" ref={ref} size={200} className="custom" />);
		expect(ref.current).toHaveClass("custom");
		expect(ref.current).toHaveStyle({ width: "200px" });
	});
});
