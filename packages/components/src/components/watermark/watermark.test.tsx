import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Watermark } from "./watermark.js";

/**
 * The decorative layer, which is always the last child.
 * @returns The layer element
 */
function layerOf(root: HTMLElement): HTMLElement {
	const layer = root.lastElementChild;
	if (!(layer instanceof HTMLElement)) throw new Error("no layer");
	return layer;
}

/**
 * Decode and parse the SVG tile drawn by the layer.
 * @returns The tile as an SVG document
 */
function tileOf(root: HTMLElement): Document {
	const encoded = /url\("data:image\/svg\+xml,(.*)"\)/.exec(layerOf(root).style.maskImage)?.[1];
	if (encoded === undefined) throw new Error("no tile");
	return new DOMParser().parseFromString(decodeURIComponent(encoded), "image/svg+xml");
}

/**
 * The lines of text in the tile.
 * @returns One string per line
 */
function linesOf(root: HTMLElement): string[] {
	return [...tileOf(root).querySelectorAll("text")].map((line) => line.textContent ?? "");
}

describe("Watermark", () => {
	it("draws the text in a layer hidden from assistive tech", () => {
		render(<Watermark data-testid="root" text="Draft"><p>Body</p></Watermark>);
		const root = screen.getByTestId("root");
		expect(layerOf(root)).toHaveAttribute("aria-hidden", "true");
		expect(linesOf(root)).toEqual(["Draft"]);
		expect(screen.queryByText("Draft")).not.toBeInTheDocument();
		expect(screen.getByText("Body")).toBeInTheDocument();
	});

	it("lets clicks through to the content", async () => {
		const onClick = vi.fn();
		render(
			<Watermark data-testid="root" text="Draft">
				<button type="button" onClick={onClick}>Save</button>
			</Watermark>,
		);
		expect(layerOf(screen.getByTestId("root")).style.pointerEvents).toBe("none");
		await userEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("draws one line per entry", () => {
		render(<Watermark data-testid="root" text={["ana@example.com", "2026-03-04"]} />);
		expect(linesOf(screen.getByTestId("root"))).toEqual(["ana@example.com", "2026-03-04"]);
	});

	it("keeps markup, quotes and invalid characters from breaking the image", () => {
		render(<Watermark data-testid="root" text={`<b> & "q" ') \u0000\ud800`} />);
		const root = screen.getByTestId("root");
		expect(tileOf(root).querySelector("b")).toBeNull();
		expect(linesOf(root)[0]?.trimEnd()).toBe(`<b> & "q" ')`);
	});

	it("applies the angle, size and gap", () => {
		render(
			<>
				<Watermark data-testid="tight" text="Draft" rotate={0} fontSize={20} gap={0} />
				<Watermark data-testid="wide" text="Draft" rotate={0} fontSize={20} gap={50} />
			</>,
		);
		const tight = tileOf(screen.getByTestId("tight"));
		const wide = tileOf(screen.getByTestId("wide"));
		expect(tight.querySelector("g")).toHaveAttribute("font-size", "20");
		expect(tight.querySelector("g")?.getAttribute("transform")).toContain("rotate(0)");
		const widthOf = (tile: Document) => Number(tile.documentElement.getAttribute("width"));
		expect(widthOf(wide) - widthOf(tight)).toBe(50);
	});

	it("passes the ref and class name", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<Watermark ref={ref} text="Draft" className="border" />);
		expect(ref.current).toHaveClass("border");
	});
});
