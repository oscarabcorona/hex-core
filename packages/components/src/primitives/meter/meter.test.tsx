import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import { Meter, getMeterZone } from "./meter.js";

describe("getMeterZone", () => {
	const usage = { min: 0, max: 100, low: 60, high: 85, optimum: 0 };
	const score = { min: 0, max: 100, low: 40, high: 70, optimum: 100 };

	it.each([
		[0, "optimal"],
		[60, "optimal"],
		[61, "fair"],
		[85, "fair"],
		[86, "poor"],
	])("rates %i as %s when low is best", (value, zone) => {
		expect(getMeterZone(value, usage)).toBe(zone);
	});

	it.each([
		[100, "optimal"],
		[70, "optimal"],
		[69, "fair"],
		[40, "fair"],
		[39, "poor"],
	])("rates %i as %s when high is best", (value, zone) => {
		expect(getMeterZone(value, score)).toBe(zone);
	});

	it("rates both outer ranges fair when the middle is best", () => {
		const middle = { min: 0, max: 100, low: 30, high: 60, optimum: 45 };
		expect([10, 45, 90].map((v) => getMeterZone(v, middle))).toEqual(["fair", "optimal", "fair"]);
	});

	it("has no zone without thresholds, and works with just one", () => {
		expect(getMeterZone(50, { min: 0, max: 100 })).toBeNull();
		expect(getMeterZone(90, { min: 0, max: 100, high: 80 })).toBe("fair");
	});
});

describe("Meter", () => {
	it("is named by its label and announces value plus zone", () => {
		render(<Meter label="Disk" value={92} low={60} high={85} optimum={0} locale="en-US" />);
		const meter = screen.getByRole("meter", { name: "Disk" });
		expect(meter).toHaveAttribute("aria-valuenow", "92");
		expect(meter).toHaveAttribute("aria-valuetext", "92%, Poor");
		expect(screen.getByText("Poor")).toBeInTheDocument();
		expect(screen.getByText("92%")).toBeInTheDocument();
	});

	it("shows no zone text without thresholds", () => {
		render(<Meter aria-label="Seats" value={5} max={25} format={{ style: "decimal" }} locale="en-US" />);
		const meter = screen.getByRole("meter", { name: "Seats" });
		expect(meter).toHaveAttribute("aria-valuetext", "5");
		expect(meter).not.toHaveAttribute("data-zone");
	});

	it("uses custom zone labels", () => {
		render(
			<Meter
				aria-label="Password"
				value={20}
				low={40}
				high={70}
				optimum={100}
				zoneLabels={{ poor: "Weak" }}
				locale="en-US"
			/>,
		);
		expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "20%, Weak");
	});

	it("clamps to the range and can hide the value", () => {
		render(<Meter aria-label="Load" value={150} showValue={false} locale="en-US" />);
		expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
		expect(screen.queryByText("100%")).not.toBeInTheDocument();
	});

	it("forwards ref and className", () => {
		const ref = createRef<HTMLDivElement>();
		render(<Meter aria-label="Load" value={1} ref={ref} className="custom" />);
		expect(ref.current).toBe(screen.getByRole("meter"));
		expect(ref.current).toHaveClass("custom");
	});
});

it("keeps the bar visible in high contrast mode", () => {
	const { container } = render(<Meter label="Disk" value={40} />);
	expect(container.querySelector('[class*="forced-colors:border"]')).not.toBeNull();
	expect(container.querySelector('[class*="forced-colors:!bg-[Highlight]"]')).not.toBeNull();
});
