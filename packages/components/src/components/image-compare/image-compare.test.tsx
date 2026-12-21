import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ImageCompare } from "./image-compare.js";

const before = <img src="/design.png" alt="Design" />;
const after = <img src="/built.png" alt="Built page" />;

describe("ImageCompare", () => {
	it("names the divider after both pictures and starts in the middle", () => {
		render(<ImageCompare before={before} after={after} beforeLabel="Design" afterLabel="Built" />);
		const divider = screen.getByRole("slider", { name: "Compare Design and Built" });
		expect(divider).toHaveValue("50");
		expect(divider).toHaveAttribute("aria-valuetext", "50% Design, 50% Built");
	});

	it("reveals more of the first picture when the divider moves", () => {
		render(<ImageCompare before={before} after={after} />);
		const divider = screen.getByRole("slider");
		fireEvent.change(divider, { target: { value: "80" } });
		expect(divider).toHaveAttribute("aria-valuetext", "80% Before, 20% After");
		expect(screen.getByAltText("Design").parentElement?.style.clipPath).toBe("inset(0 20% 0 0)");
	});

	it("clamps the starting position", () => {
		render(<ImageCompare before={before} after={after} defaultPosition={140} />);
		expect(screen.getByRole("slider")).toHaveValue("100");
	});

	it("shows both pictures with labels and no control side by side", () => {
		render(<ImageCompare mode="side-by-side" before={before} after={after} />);
		expect(screen.queryByRole("slider")).toBeNull();
		expect(screen.getByText("Before")).toBeInTheDocument();
		expect(screen.getByAltText("Built page")).toBeInTheDocument();
	});
});
