import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Flashcard } from "./flashcard.js";

describe("Flashcard", () => {
	it("renders both faces in the DOM (intentional for screen readers)", () => {
		const { container } = render(<Flashcard front="Q" back="A" />);
		expect(container.querySelector('[data-hex-flashcard-face][data-side="front"]')?.textContent).toBe("Q");
		expect(container.querySelector('[data-hex-flashcard-face][data-side="back"]')?.textContent).toBe("A");
	});

	it("starts unflipped by default", () => {
		const { container } = render(<Flashcard front="Q" back="A" />);
		expect(container.querySelector("[data-hex-flashcard]")).toHaveAttribute("data-flipped", "false");
	});

	it("honors defaultFlipped for the uncontrolled initial state", () => {
		const { container } = render(<Flashcard front="Q" back="A" defaultFlipped />);
		expect(container.querySelector("[data-hex-flashcard]")).toHaveAttribute("data-flipped", "true");
	});

	it("toggles flipped state on click in uncontrolled mode", () => {
		const { container } = render(<Flashcard front="Q" back="A" />);
		const card = container.querySelector("[data-hex-flashcard]") as HTMLDivElement;
		fireEvent.click(card);
		expect(card).toHaveAttribute("data-flipped", "true");
		fireEvent.click(card);
		expect(card).toHaveAttribute("data-flipped", "false");
	});

	it("does not mutate internal state when controlled", () => {
		const { container, rerender } = render(<Flashcard front="Q" back="A" flipped={false} />);
		const card = container.querySelector("[data-hex-flashcard]") as HTMLDivElement;
		fireEvent.click(card);
		// Still false because parent owns the state.
		expect(card).toHaveAttribute("data-flipped", "false");
		rerender(<Flashcard front="Q" back="A" flipped={true} />);
		expect(card).toHaveAttribute("data-flipped", "true");
	});

	it("calls onFlipChange with the next value", () => {
		const onFlipChange = vi.fn();
		const { container } = render(<Flashcard front="Q" back="A" onFlipChange={onFlipChange} />);
		fireEvent.click(container.querySelector("[data-hex-flashcard]") as HTMLDivElement);
		expect(onFlipChange).toHaveBeenCalledWith(true);
		fireEvent.click(container.querySelector("[data-hex-flashcard]") as HTMLDivElement);
		expect(onFlipChange).toHaveBeenCalledWith(false);
	});

	it("flips through a real button, which brings Enter and Space with it", () => {
		const onFlipChange = vi.fn();
		const { getByRole } = render(<Flashcard front="Q" back="A" onFlipChange={onFlipChange} />);
		const button = getByRole("button", { name: "Q" });
		expect(button.tagName).toBe("BUTTON");
		// Browsers turn Enter and Space on a button into a click.
		fireEvent.click(button);
		expect(onFlipChange).toHaveBeenCalledTimes(1);
		expect(onFlipChange).toHaveBeenCalledWith(true);
	});

	it("merges className onto the container", () => {
		const { container } = render(<Flashcard front="Q" back="A" className="custom-fc" />);
		expect(container.querySelector("[data-hex-flashcard]")?.getAttribute("class")).toContain("custom-fc");
	});

	it("respects width and height props as inline styles", () => {
		const { container } = render(<Flashcard front="Q" back="A" width={500} height={300} />);
		const card = container.querySelector("[data-hex-flashcard]") as HTMLDivElement;
		expect(card.style.width).toBe("500px");
		expect(card.style.height).toBe("300px");
	});

	it("renders without crashing at zero dimensions (degenerate but defensive)", () => {
		const { container } = render(<Flashcard front="Q" back="A" width={0} height={0} />);
		expect(container.querySelector("[data-hex-flashcard]")).not.toBeNull();
	});

	it("applies the flipDurationMs prop to the inner transition-duration", () => {
		const { container } = render(<Flashcard front="Q" back="A" flipDurationMs={120} />);
		const inner = container.querySelector("[data-hex-flashcard-inner]") as HTMLDivElement;
		expect(inner.style.transitionDuration).toBe("120ms");
	});

	it("takes focus on a click on a face, so Space flips it back", () => {
		const { container } = render(<Flashcard front="Q" back="A" />);
		const face = container.querySelector('[data-hex-flashcard-face][data-side="front"]');
		if (!face) throw new Error("no front face");
		fireEvent.click(face);
		expect(container.querySelector("[data-hex-flashcard-button]")).toHaveFocus();
	});

	it("leaves focus on a control clicked inside a face", () => {
		const { getByRole } = render(
			<Flashcard flipped={false} front={<input aria-label="Guess" />} back="A" />,
		);
		const input = getByRole("textbox", { name: "Guess" });
		input.focus();
		fireEvent.click(input);
		expect(input).toHaveFocus();
	});
});
