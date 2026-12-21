import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UsageMeter } from "./usage-meter.js";

describe("UsageMeter", () => {
	it("exposes the amounts as a meter", () => {
		render(<UsageMeter label="Spent" value={2} max={5} valueText="$2.00" maxText="$5.00" />);
		const meter = screen.getByRole("meter", { name: "Spent" });
		expect(meter).toHaveAttribute("aria-valuenow", "2");
		expect(meter).toHaveAttribute("aria-valuemax", "5");
		expect(meter).toHaveAttribute("aria-valuetext", "$2.00 of $5.00");
	});

	it("translates the word between the amounts", () => {
		render(<UsageMeter label="Gasto" value={2} max={5} ofLabel="de" />);
		const meter = screen.getByRole("meter", { name: "Gasto" });
		expect(meter).toHaveAttribute("aria-valuetext", "2 de 5");
		expect(meter.previousElementSibling).toHaveTextContent("2 de 5");
	});

	it("warns in words near the limit", () => {
		render(<UsageMeter label="Spent" value={4} max={5} />);
		expect(screen.getByText("Near the limit")).toBeInTheDocument();
		expect(screen.queryByText("Limit reached")).toBeNull();
	});

	it("caps the bar and says so when over the limit", () => {
		render(<UsageMeter label="Spent" value={9} max={5} note="Paused" />);
		const meter = screen.getByRole("meter");
		expect(meter).toHaveAttribute("aria-valuenow", "5");
		expect(meter).toHaveAttribute("aria-valuetext", "9 of 5, Limit reached");
		expect(meter.firstElementChild).toHaveStyle({ width: "100%" });
		expect(screen.getByText("Paused")).toBeInTheDocument();
	});

	it("treats a limit of zero as reached", () => {
		render(<UsageMeter label="Spent" value={0} max={0} />);
		expect(screen.getByText("Limit reached")).toBeInTheDocument();
	});
});
