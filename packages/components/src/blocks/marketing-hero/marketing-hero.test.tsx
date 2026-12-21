import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingHero } from "./marketing-hero.js";

describe("MarketingHero", () => {
	it("renders the title as the page <h1>", () => {
		render(<MarketingHero title="Ship faster" />);
		expect(screen.getByRole("heading", { level: 1, name: "Ship faster" })).toBeInTheDocument();
	});

	it("renders eyebrow, description, and actions when provided", () => {
		render(
			<MarketingHero
				title="T"
				eyebrow="New"
				description="Subcopy"
				actions={<button type="button">Go</button>}
			/>,
		);
		expect(screen.getByText("New")).toBeInTheDocument();
		expect(screen.getByText("Subcopy")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
	});

	it("renders media in split layout", () => {
		render(<MarketingHero title="T" layout="split" media={<img alt="shot" src="/x.png" />} />);
		expect(screen.getByAltText("shot")).toBeInTheDocument();
	});

	it("puts the copy on top of the media in photo layout", () => {
		render(
			<MarketingHero title="Bread" description="Since 1990" layout="photo" media={<img alt="oven" src="/x.png" />} />,
		);
		expect(screen.getByAltText("oven")).toBeInTheDocument();
		// Light copy on a dark scrim in both modes: the tokens swap, so the classes do too.
		const { className } = screen.getByRole("heading", { level: 1, name: "Bread" });
		expect(className).toMatch(/(^| )text-background/);
		expect(className).toMatch(/dark:text-foreground/);
		expect(screen.getByText("Since 1990")).toBeInTheDocument();
	});
});
