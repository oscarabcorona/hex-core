import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Progress } from "./progress.js";

describe("Progress", () => {
	it("renders an accessible progressbar role", () => {
		render(<Progress value={40} aria-label="Loading" />);
		expect(screen.getByRole("progressbar", { name: "Loading" })).toBeInTheDocument();
	});

	it("reflects the value via aria-valuenow", () => {
		render(<Progress value={60} aria-label="t" />);
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "60");
	});

	it("uses max=100 by default", () => {
		render(<Progress value={25} aria-label="t" />);
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "100");
	});

	it("respects a custom max", () => {
		render(<Progress value={25} max={50} aria-label="t" />);
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "50");
	});

	it("clamps undefined value to 0 in the ARIA wiring", () => {
		render(<Progress aria-label="t" />);
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
	});

	it("merges consumer className with default classes", () => {
		render(<Progress value={10} aria-label="t" className="custom-class" />);
		const bar = screen.getByRole("progressbar");
		expect(bar).toHaveClass("custom-class");
		expect(bar).toHaveClass("rounded-full");
	});

	it("forwards ref to the underlying root element", () => {
		const ref = { current: null } as React.MutableRefObject<HTMLDivElement | null>;
		render(<Progress value={10} aria-label="t" ref={ref} />);
		expect(ref.current).toBeInstanceOf(HTMLDivElement);
	});
});

describe("Progress with unusual numbers", () => {
	it.each([
		[120, 100, "100", "100", "translateX(-0%)"],
		[-5, 100, "0", "100", "translateX(-100%)"],
		[Number.NaN, 100, "0", "100", "translateX(-100%)"],
		[25, 0, "25", "100", "translateX(-75%)"],
		[25, Number.NaN, "25", "100", "translateX(-75%)"],
	])("treats %d of %d as valid", (value, max, now, limit, transform) => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		render(<Progress value={value} max={max} aria-label="t" />);
		const bar = screen.getByRole("progressbar");
		expect(bar).toHaveAttribute("aria-valuenow", now);
		expect(bar).toHaveAttribute("aria-valuemax", limit);
		expect(bar.firstElementChild).toHaveStyle({ transform });
		expect(error).not.toHaveBeenCalled();
		error.mockRestore();
	});

	it("fills from the reading side and stays visible in high contrast mode", () => {
		render(<Progress value={25} aria-label="t" />);
		expect(screen.getByRole("progressbar").firstElementChild).toHaveClass(
			"rtl:[scale:-1_1]",
			"forced-colors:bg-[Highlight]",
		);
	});
});
