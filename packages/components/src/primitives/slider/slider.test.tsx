import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Slider } from "./slider.js";

describe("Slider a11y wiring", () => {
	it("mirrors the Root aria-label onto a single thumb", () => {
		render(<Slider aria-label="Volume" defaultValue={[40]} max={100} />);
		expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
	});

	it("uses thumbLabels to disambiguate each thumb in a range slider", () => {
		render(
			<Slider
				aria-label="Price range"
				thumbLabels={["Minimum price", "Maximum price"]}
				defaultValue={[20, 80]}
				min={0}
				max={100}
			/>,
		);
		expect(
			screen.getByRole("slider", { name: "Minimum price" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("slider", { name: "Maximum price" }),
		).toBeInTheDocument();
	});

	it("falls back to indexed labels when only Root aria-label is provided for a range", () => {
		render(
			<Slider
				aria-label="Price range"
				defaultValue={[20, 80]}
				min={0}
				max={100}
			/>,
		);
		expect(
			screen.getByRole("slider", { name: "Price range (1 of 2)" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("slider", { name: "Price range (2 of 2)" }),
		).toBeInTheDocument();
	});

	it("prefers thumbLabels over Root aria-label on a single-thumb slider (no double-labelling)", () => {
		render(
			<Slider
				aria-label="Volume"
				thumbLabels={["Custom volume"]}
				defaultValue={[40]}
				max={100}
			/>,
		);
		expect(
			screen.getByRole("slider", { name: "Custom volume" }),
		).toBeInTheDocument();
		// "Volume" is set on the Root for non-Thumb assistive announcements,
		// but the Thumb itself must answer to "Custom volume" only.
		expect(screen.queryByRole("slider", { name: "Volume" })).toBeNull();
	});
});

describe("Slider thumbLabels length validation", () => {
	let warn: ReturnType<typeof vi.spyOn>;
	beforeEach(() => {
		warn = vi.spyOn(console, "warn").mockImplementation(() => {});
	});
	afterEach(() => {
		warn.mockRestore();
	});

	it("warns in development when thumbLabels.length !== value.length", () => {
		render(
			<Slider
				aria-label="Range"
				thumbLabels={["Only one"]}
				defaultValue={[20, 80]}
				min={0}
				max={100}
			/>,
		);
		expect(warn).toHaveBeenCalledOnce();
		expect(warn.mock.calls[0]?.[0]).toMatch(/thumbLabels\.length \(1\)/);
		expect(warn.mock.calls[0]?.[0]).toMatch(/value\.length \(2\)/);
	});

	it("does not warn when thumbLabels matches value length", () => {
		render(
			<Slider
				aria-label="Range"
				thumbLabels={["A", "B"]}
				defaultValue={[20, 80]}
				min={0}
				max={100}
			/>,
		);
		expect(warn).not.toHaveBeenCalled();
	});
});

describe("Slider root", () => {
	it("keeps its label when you give it a role of your own", () => {
		render(<Slider aria-label="Volume" role="group" />);
		expect(screen.getByRole("group", { name: "Volume" })).toBeInTheDocument();
	});

	it("keeps aria-labelledby too, but not in a role that takes no name", () => {
		const { rerender } = render(<Slider aria-labelledby="title" role="group" data-testid="root" />);
		expect(screen.getByTestId("root")).toHaveAttribute("aria-labelledby", "title");
		rerender(<Slider aria-labelledby="title" role="presentation" data-testid="root" />);
		expect(screen.getByTestId("root")).not.toHaveAttribute("aria-labelledby");
	});
});

describe("Slider layout", () => {
	it("draws a column when vertical", () => {
		render(<Slider aria-label="Volume" orientation="vertical" defaultValue={[40]} data-testid="root" />);
		const root = screen.getByTestId("root");
		expect(root).toHaveClass("h-40", "flex-col");
		expect(root).not.toHaveClass("w-full");
		expect(root.firstElementChild).toHaveClass("w-2");
		expect(root.firstElementChild).not.toHaveClass("h-2");
	});

	it("lets className set the vertical height", () => {
		render(
			<Slider aria-label="Volume" orientation="vertical" className="h-24" data-testid="root" />,
		);
		expect(screen.getByTestId("root")).toHaveClass("h-24");
		expect(screen.getByTestId("root")).not.toHaveClass("h-40");
	});

	it("dims the whole slider when disabled", () => {
		render(<Slider aria-label="Volume" disabled data-testid="root" />);
		const root = screen.getByTestId("root");
		expect(root).toHaveAttribute("data-disabled");
		expect(root).toHaveClass("data-[disabled]:opacity-50");
	});
});
