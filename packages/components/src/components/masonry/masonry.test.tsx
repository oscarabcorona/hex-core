import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Masonry, MasonryItem } from "./masonry.js";

const NAMES = ["One", "Two", "Three", "Four"];

describe("Masonry", () => {
	it("is a list whose document order is the order given", () => {
		render(
			<Masonry aria-label="Notes" columns={3}>
				{NAMES.map((name) => (
					<MasonryItem key={name}>{name}</MasonryItem>
				))}
			</Masonry>,
		);
		expect(screen.getByRole("list", { name: "Notes" })).toBeInTheDocument();
		expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(NAMES);
	});

	it("tabs through items in that same order", async () => {
		render(
			<Masonry columns={2}>
				{NAMES.map((name) => (
					<MasonryItem key={name}>
						<button type="button">{name}</button>
					</MasonryItem>
				))}
			</Masonry>,
		);
		for (const name of NAMES) {
			await userEvent.tab();
			expect(screen.getByRole("button", { name })).toHaveFocus();
		}
	});

	it("applies one count everywhere, or one per breakpoint", () => {
		const { rerender } = render(<Masonry columns={4} />);
		expect(screen.getByRole("list")).toHaveClass("columns-4");
		rerender(<Masonry columns={{ md: 2, xl: 5 }} />);
		expect(screen.getByRole("list")).toHaveClass("columns-1", "md:columns-2", "xl:columns-5");
		expect(screen.getByRole("list")).not.toHaveClass("columns-4");
	});

	it("renders on the server and forwards refs and className", () => {
		expect(renderToString(<Masonry columns={2} />)).toContain("columns-2");
		const list = createRef<HTMLUListElement>();
		const item = createRef<HTMLLIElement>();
		render(
			<Masonry ref={list} className="custom">
				<MasonryItem ref={item} className="custom-item" />
			</Masonry>,
		);
		expect(list.current).toHaveClass("custom");
		expect(item.current).toHaveClass("custom-item");
	});
});
