import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Blockquote } from "./blockquote.js";

describe("Blockquote", () => {
	it("keeps the caption outside the quoted words", () => {
		render(
			<Blockquote attribution="Ada" source="Notes" cite="https://example.com/notes">
				<p>Quoted</p>
			</Blockquote>,
		);
		expect(screen.getByRole("figure")).toBeInTheDocument();
		const quote = screen.getByRole("blockquote");
		expect(quote).toHaveTextContent(/^Quoted$/);
		expect(quote).toHaveAttribute("cite", "https://example.com/notes");
		const link = screen.getByRole("link", { name: "Notes" });
		expect(link).toHaveAttribute("href", "https://example.com/notes");
		expect(link.closest("cite")).not.toBeNull();
		expect(link.closest("figcaption")).toHaveTextContent("Ada, Notes");
	});

	it("omits the caption when there is nobody to name", () => {
		render(<Blockquote>Quoted</Blockquote>);
		expect(screen.getByRole("figure").querySelector("figcaption")).toBeNull();
	});

	it("shows a source without a URL as text", () => {
		render(<Blockquote source="Notes">Quoted</Blockquote>);
		expect(screen.getByText("Notes").tagName).toBe("CITE");
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("drops an unsafe URL from the link and the cite attribute", () => {
		render(<Blockquote source="Notes" cite="javascript:alert(1)">Quoted</Blockquote>);
		expect(screen.queryByRole("link")).not.toBeInTheDocument();
		expect(screen.getByRole("blockquote")).not.toHaveAttribute("cite");
	});

	it("passes the ref and merges classes", () => {
		const ref = React.createRef<HTMLElement>();
		render(<Blockquote ref={ref} className="ps-9">Quoted</Blockquote>);
		expect(ref.current).toBe(screen.getByRole("figure"));
		expect(ref.current).toHaveClass("ps-9");
	});

	it("keeps a focus outline for forced colors", () => {
		render(<Blockquote source="Notes" cite="https://example.com">Quoted</Blockquote>);
		expect(screen.getByRole("link")).toHaveClass("focus-visible:outline-hidden");
	});
});
