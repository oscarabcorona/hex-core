import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketingLocation } from "./marketing-location.js";

const HOURS = [
	{ days: "Monday", hours: "7:00 – 18:00", current: true },
	{ days: "Sunday", hours: "Closed" },
];

describe("MarketingLocation", () => {
	it("pairs each day with its hours", () => {
		render(<MarketingLocation title="Visit us" hours={HOURS} />);
		expect(screen.getByRole("heading", { level: 2, name: "Visit us" })).toBeInTheDocument();
		expect(screen.getAllByRole("term").map((n) => n.textContent)).toEqual(["Monday", "Sunday"]);
		expect(screen.getAllByRole("definition").map((n) => n.textContent)).toEqual(["7:00 – 18:00", "Closed"]);
	});

	it("renders address, contact and map only when given, and translates the hours heading", () => {
		const { container, rerender } = render(<MarketingLocation title="T" hours={HOURS} />);
		expect(container.querySelector("address")).toBeNull();
		rerender(
			<MarketingLocation
				title="T"
				hours={HOURS}
				hoursLabel="Horario"
				address="12 Mill Street"
				contact={<a href="tel:+15550100">555 0100</a>}
				map={<iframe title="Map" />}
			/>,
		);
		expect(screen.getByText("12 Mill Street")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "555 0100" })).toHaveAttribute("href", "tel:+15550100");
		expect(screen.getByTitle("Map")).toBeInTheDocument();
		expect(screen.getByRole("heading", { level: 3, name: "Horario" })).toBeInTheDocument();
	});
});
