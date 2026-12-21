import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingGallery } from "./marketing-gallery.js";

const PHOTOS = [
	{ image: <img src="/a.jpg" alt="Loaves" />, caption: "Every morning" },
	{ image: <img src="/b.jpg" alt="Counter" />, href: "/photos/b" },
];

describe("MarketingGallery", () => {
	it("renders one figure per photo with its caption", () => {
		render(<MarketingGallery title="Photos" photos={PHOTOS} />);
		expect(screen.getByRole("heading", { level: 2, name: "Photos" })).toBeInTheDocument();
		expect(screen.getAllByRole("figure")).toHaveLength(2);
		expect(screen.getByAltText("Loaves")).toBeInTheDocument();
		expect(screen.getByText("Every morning")).toBeInTheDocument();
	});

	it("names a linked photo by its alt text", () => {
		render(<MarketingGallery photos={PHOTOS} />);
		expect(screen.getByRole("link", { name: "Counter" })).toHaveAttribute("href", "/photos/b");
	});

	it("enlarges only the first photo in mosaic layout", () => {
		render(<MarketingGallery layout="mosaic" photos={PHOTOS} />);
		const [first, second] = screen.getAllByRole("listitem");
		expect(first.className).toMatch(/row-span-2/);
		expect(second.className).not.toMatch(/row-span-2/);
		// Without containment a portrait photo sizes the rows and leaves gaps.
		expect(first.querySelector("figure > *")?.className).toMatch(/contain:size/);
	});
});
