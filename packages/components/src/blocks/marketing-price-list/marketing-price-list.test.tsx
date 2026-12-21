import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingPriceList } from "./marketing-price-list.js";

const CATEGORIES = [
	{ title: "Breads", items: [{ name: "Sourdough", price: "$7", description: "800 g" }] },
	{ title: "Pastries", items: [{ name: "Croissant", price: "$3.50" }, { name: "Roll", price: "$4", badge: <i>New</i> }] },
];

describe("MarketingPriceList", () => {
	it("groups items under their category with name and price", () => {
		render(<MarketingPriceList title="Menu" categories={CATEGORIES} footnote="Tax included" />);
		expect(screen.getByRole("heading", { level: 3, name: "Breads" })).toBeInTheDocument();
		const [breads, pastries] = screen.getAllByRole("list");
		expect(within(breads).getAllByRole("listitem")).toHaveLength(1);
		expect(within(breads).getByRole("listitem")).toHaveTextContent("Sourdough$7800 g");
		expect(within(pastries).getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByText("New")).toBeInTheDocument();
		expect(screen.getByText("Tax included")).toBeInTheDocument();
	});

	it("does not skip a heading level when there is no section title", () => {
		render(<MarketingPriceList categories={CATEGORIES} />);
		expect(screen.getByRole("heading", { level: 2, name: "Breads" })).toBeInTheDocument();
	});
});
