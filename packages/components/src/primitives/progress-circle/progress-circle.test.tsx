import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgressCircle } from "./progress-circle.js";

/**
 * Read the dash pattern of the value arc, the last path in the SVG.
 * @param root - The progressbar element
 * @returns The dash pattern, or null when there is no value arc
 */
function arcDash(root: HTMLElement): string | null {
	return root.querySelectorAll("path")[1]?.getAttribute("stroke-dasharray") ?? null;
}

describe("ProgressCircle", () => {
	it("exposes the value, range and default percentage text", () => {
		render(<ProgressCircle value={30} max={120} label="Upload" />);
		const bar = screen.getByRole("progressbar", { name: "Upload" });
		expect(bar).toHaveAttribute("aria-valuenow", "30");
		expect(bar).toHaveAttribute("aria-valuemax", "120");
		expect(bar).toHaveAttribute("aria-valuetext", "25%");
		expect(arcDash(bar)).toBe("25 100");
	});

	it("omits the value while indeterminate, for undefined and null alike", () => {
		const { rerender } = render(<ProgressCircle />);
		const bar = screen.getByRole("progressbar");
		expect(bar).not.toHaveAttribute("aria-valuenow");
		expect(bar).toHaveAttribute("data-state", "indeterminate");
		rerender(<ProgressCircle value={null} />);
		expect(bar).not.toHaveAttribute("aria-valuenow");
		rerender(<ProgressCircle value={0} />);
		expect(bar).toHaveAttribute("aria-valuenow", "0");
	});

	it("clamps out-of-range values and survives a bad max", () => {
		const { rerender } = render(<ProgressCircle value={250} />);
		const bar = screen.getByRole("progressbar");
		expect(bar).toHaveAttribute("aria-valuenow", "100");
		expect(bar).toHaveAttribute("data-state", "complete");
		rerender(<ProgressCircle value={-5} />);
		expect(bar).toHaveAttribute("aria-valuenow", "0");
		rerender(<ProgressCircle value={50} max={0} />);
		expect(bar).toHaveAttribute("aria-valuetext", "50%");
	});

	it("draws no value arc at zero", () => {
		render(<ProgressCircle value={0} />);
		expect(arcDash(screen.getByRole("progressbar"))).toBeNull();
	});

	it("uses a half-height canvas for the semicircle", () => {
		const { container } = render(<ProgressCircle value={50} shape="semicircle" />);
		expect(container.querySelector("svg")).toHaveAttribute("viewBox", "0 0 100 50");
	});

	it("shows the center label and speaks valueText", () => {
		render(
			<ProgressCircle value={3} max={8} valueText="3 of 8 files">
				3/8
			</ProgressCircle>,
		);
		expect(screen.getByText("3/8")).toBeInTheDocument();
		expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "3 of 8 files");
	});

	it("prefers aria-labelledby over the label", () => {
		render(
			<>
				<span id="heading">Backup</span>
				<ProgressCircle value={1} aria-labelledby="heading" />
			</>,
		);
		expect(screen.getByRole("progressbar", { name: "Backup" })).not.toHaveAttribute("aria-label");
	});

	it("renders to a string on the server and forwards ref and className", () => {
		expect(renderToString(<ProgressCircle value={10} />)).toContain('role="progressbar"');
		const ref = createRef<HTMLDivElement>();
		render(<ProgressCircle value={10} ref={ref} className="custom" />);
		expect(ref.current).toHaveClass("custom");
	});
});
