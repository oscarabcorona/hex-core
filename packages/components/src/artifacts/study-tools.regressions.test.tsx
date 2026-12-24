import { act, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cloze } from "./cloze/cloze.js";
import { CompareTable } from "./compare-table/compare-table.js";
import { Deck } from "./deck/deck.js";
import { Flashcard } from "./flashcard/flashcard.js";
import { ImageOcclusion } from "./image-occlusion/image-occlusion.js";
import { Pyramid } from "./pyramid/pyramid.js";
import { Quiz } from "./quiz/quiz.js";
import { Venn } from "./venn/venn.js";

/** Find one element or fail the test. */
function find(root: ParentNode, selector: string): HTMLElement {
	const el = root.querySelector<HTMLElement>(selector);
	if (!el) throw new Error(`No element matches ${selector}`);
	return el;
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
});

describe("Deck regressions", () => {
	it("keeps its place when the parent re-renders with inline cards", () => {
		function Parent() {
			const [, setCount] = React.useState(0);
			return (
				<Deck
					cards={[
						{ id: "1", front: "F1", back: "B1" },
						{ id: "2", front: "F2", back: "B2" },
					]}
					onCardChange={() => setCount((n) => n + 1)}
				/>
			);
		}
		const { container } = render(<Parent />);
		fireEvent.click(find(container, "[data-hex-deck-next]"));
		expect(find(container, "[data-hex-deck]")).toHaveAttribute("data-index", "1");
	});

	it("starts again when the cards are different ones", () => {
		const cards = (p: string) => ["1", "2"].map((n) => ({ id: p + n, front: p + n, back: "x" }));
		const { container, rerender } = render(<Deck cards={cards("a")} />);
		fireEvent.click(find(container, "[data-hex-deck-next]"));
		rerender(<Deck cards={cards("b")} />);
		expect(find(container, "[data-hex-deck]")).toHaveAttribute("data-index", "0");
		expect(find(container, '[data-side="front"]').textContent).toBe("b1");
	});

	it("hydrates a shuffled deck without a mismatch, then shuffles", async () => {
		const cards = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, front: `F${i}`, back: `B${i}` }));
		const host = document.createElement("div");
		document.body.append(host);
		host.innerHTML = renderToString(<Deck cards={cards} shuffle />);
		expect(find(host, '[data-side="front"]').textContent).toBe("F0");
		// Fisher-Yates with random() = 0 moves the second card to the front.
		vi.spyOn(Math, "random").mockReturnValue(0);
		const onRecoverableError = vi.fn();
		const root = await act(async () => hydrateRoot(host, <Deck cards={cards} shuffle />, { onRecoverableError }));
		expect(onRecoverableError).not.toHaveBeenCalled();
		expect(find(host, '[data-side="front"]').textContent).toBe("F1");
		act(() => root.unmount());
		host.remove();
	});

	it("keeps focus on Next at the last card", () => {
		const { container } = render(
			<Deck cards={[{ id: "1", front: "a", back: "b" }, { id: "2", front: "c", back: "d" }]} />,
		);
		const next = find(container, "[data-hex-deck-next]");
		next.focus();
		fireEvent.click(next);
		expect(next).toHaveAttribute("aria-disabled", "true");
		expect(next).not.toBeDisabled();
		expect(next).toHaveFocus();
		fireEvent.click(next);
		expect(find(container, "[data-hex-deck]")).toHaveAttribute("data-index", "1");
	});

	it("lets the controls shrink on a narrow screen", () => {
		const { container } = render(<Deck cards={[{ id: "1", front: "a", back: "b" }]} ratingSlot={() => "r"} />);
		expect(find(container, "[data-hex-deck-controls]").style.maxWidth).toBe("100%");
		expect(find(container, "[data-hex-deck-rating-slot]").style.maxWidth).toBe("100%");
	});
});

describe("Flashcard regressions", () => {
	it("names the button after the face that is showing and announces the flip", () => {
		const { container } = render(<Flashcard front="Capital of France?" back="Paris" />);
		expect(find(container, "[aria-live]").textContent).toBe("");
		const button = screen.getByRole("button", { name: "Capital of France?" });
		fireEvent.click(button);
		expect(screen.getByRole("button", { name: "Paris" })).toBe(button);
		expect(find(container, "[aria-live]").textContent).toBe("Paris");
	});

	it("uses the consumer's aria-label when there is one", () => {
		render(<Flashcard front="Q" back="A" aria-label="Card 1" />);
		expect(screen.getByRole("button", { name: "Card 1" })).toBeInTheDocument();
	});

	it("makes the hidden face inert", () => {
		const { container } = render(<Flashcard front="Q" back={<a href="#paris">Paris</a>} />);
		const front = find(container, '[data-side="front"]');
		const back = find(container, '[data-side="back"]');
		expect(back).toHaveAttribute("inert");
		expect(back).toHaveAttribute("aria-hidden", "true");
		expect(front).not.toHaveAttribute("inert");
		fireEvent.click(find(container, "[data-hex-flashcard]"));
		expect(front).toHaveAttribute("inert");
		expect(back).not.toHaveAttribute("inert");
		expect(back).not.toHaveAttribute("aria-hidden");
	});

	it("does not nest face content in the flip button, and leaves its keys alone", () => {
		const { container } = render(<Flashcard front={<button type="button">Play</button>} back="A" />);
		const play = screen.getByText("Play");
		expect(play.parentElement?.closest('button, [role="button"]')).toBeNull();
		expect(fireEvent.keyDown(play, { key: "Enter" })).toBe(true);
		expect(find(container, "[data-hex-flashcard]")).toHaveAttribute("data-flipped", "false");
	});

	it("keeps the consumer's style and handlers", () => {
		const onClick = vi.fn();
		const { container } = render(<Flashcard front="Q" back="A" style={{ opacity: 0.5 }} onClick={onClick} />);
		const card = find(container, "[data-hex-flashcard]");
		expect(card.style.opacity).toBe("0.5");
		expect(card.style.maxWidth).toBe("100%");
		fireEvent.click(card);
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(card).toHaveAttribute("data-flipped", "true");
	});

	it("scrolls long faces and skips the flip under reduced motion", () => {
		const { container } = render(<Flashcard front="Q" back="A" />);
		expect(find(container, '[data-side="front"]').className).toContain("overflow-y-auto");
		expect(find(container, "[data-hex-flashcard-inner]").className).toContain("motion-reduce:transition-none");
	});
});

describe("Cloze regressions", () => {
	it("hides the answer with visibility, which forced colors cannot undo", () => {
		const { container } = render(<Cloze parts={["The ", { hidden: "powerhouse" }]} />);
		const blank = find(container, "[data-hex-cloze-blank]");
		expect(find(blank, ".invisible").textContent).toBe("powerhouse");
		expect(blank.className).toContain("forced-colors:border");
		fireEvent.click(blank);
		expect(blank.querySelector(".invisible")).toBeNull();
	});

	it("hides everything again for a new sentence, but not for an equal one", () => {
		const { container, rerender } = render(<Cloze revealMode="all" parts={["Q1 ", { hidden: "one" }]} />);
		fireEvent.click(find(container, "[data-hex-cloze-blank]"));
		rerender(<Cloze revealMode="all" parts={["Q1 ", { hidden: "one" }]} />);
		expect(find(container, "[data-hex-cloze-blank]")).toHaveAttribute("data-revealed", "true");
		rerender(<Cloze revealMode="all" parts={["Q2 ", { hidden: "SECRET" }, { hidden: "x" }]} />);
		expect(find(container, "[data-hex-cloze-blank]")).toHaveAttribute("data-revealed", "false");
	});
});

describe("Quiz regressions", () => {
	const options = (p: string) => ["a", "b"].map((id) => ({ id, label: p + id, correct: id === "a" }));

	it("clears the answer when the question changes, even with reused option ids", () => {
		const { container, rerender } = render(<Quiz question="Q1" options={options("1")} />);
		fireEvent.click(find(container, "input"));
		fireEvent.click(find(container, "[data-hex-quiz-submit]"));
		rerender(<Quiz question="Q1" options={options("1")} />);
		expect(find(container, "[data-hex-quiz]")).toHaveAttribute("data-submitted", "true");
		rerender(<Quiz question="Q2" options={options("2")} />);
		expect(find(container, "[data-hex-quiz]")).toHaveAttribute("data-submitted", "false");
		expect(find(container, "input")).not.toBeChecked();
	});

	it("names the options group after the question and writes each result out", () => {
		const { container } = render(<Quiz question="Which one?" options={options("")} />);
		expect(screen.getByRole("radiogroup", { name: "Which one?" })).toBeInTheDocument();
		fireEvent.click(screen.getByRole("radio", { name: "b" }));
		fireEvent.click(find(container, "[data-hex-quiz-submit]"));
		expect(find(container, '[data-state="incorrect"]').textContent).toContain("Incorrect");
		expect(find(container, '[data-state="missed"]').textContent).toContain("Missed");
	});
});

describe("ImageOcclusion regressions", () => {
	const regions = [{ id: "a", x: 0.1, y: 0.1, width: 0.2, height: 0.2, label: "Left ventricle" }];

	it("reports a reveal once in StrictMode", () => {
		const onRegionReveal = vi.fn();
		const { container } = render(
			<React.StrictMode>
				<ImageOcclusion src="/a.png" alt="x" regions={regions} onRegionReveal={onRegionReveal} />
			</React.StrictMode>,
		);
		fireEvent.click(find(container, "button"));
		expect(onRegionReveal).toHaveBeenCalledTimes(1);
	});

	it("keeps the answer out of the name and behind a solid cover until revealed", () => {
		const { container } = render(<ImageOcclusion src="/a.png" alt="x" regions={regions} />);
		const region = find(container, "button");
		expect(region.getAttribute("aria-label")).not.toContain("Left ventricle");
		expect(region.className).not.toMatch(/opacity-\d|bg-primary\//);
		fireEvent.click(region);
		expect(region.getAttribute("aria-label")).toContain("Left ventricle");
		// Fading the whole button would fade its focus ring too.
		expect(region.className).not.toMatch(/opacity-\d/);
	});

	it("covers the regions again for another image", () => {
		const { container, rerender } = render(<ImageOcclusion src="/a.png" alt="x" regions={regions} />);
		fireEvent.click(find(container, "button"));
		rerender(<ImageOcclusion src="/b.png" alt="x" regions={regions} />);
		expect(find(container, "button")).toHaveAttribute("data-revealed", "false");
	});
});

describe("CompareTable regressions", () => {
	const subjects = [
		{ id: "a", label: "Basic" },
		{ id: "b", label: "Pro" },
	];
	const attributes = [{ id: "sso", label: "SSO", values: { a: true, b: false } }];

	it("writes booleans and differences as text", () => {
		const { container } = render(<CompareTable highlightDifferences subjects={subjects} attributes={attributes} />);
		expect(find(container, 'td[data-subject-id="a"]').textContent).toBe("Yes");
		const differing = find(container, 'td[data-subject-id="b"]').textContent;
		expect(differing).toContain("No");
		expect(differing).toContain("different");
	});

	it("gives each clickable cell a named button that fires once", () => {
		const onCellClick = vi.fn();
		render(<CompareTable subjects={subjects} attributes={attributes} onCellClick={onCellClick} />);
		fireEvent.click(screen.getByRole("button", { name: "SSO Pro No" }));
		expect(onCellClick).toHaveBeenCalledTimes(1);
		expect(onCellClick).toHaveBeenCalledWith("b", "sso");
	});

	it("is a named, focusable scroll region with no empty header", () => {
		const { container } = render(<CompareTable subjects={subjects} attributes={attributes} />);
		expect(screen.getByRole("region", { name: "Comparison table" })).toHaveAttribute("tabindex", "0");
		expect(find(container, "thead th").textContent).toBe("Attribute");
	});
});

describe("development warnings", () => {
	it("stay quiet in production", () => {
		vi.stubEnv("NODE_ENV", "production");
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		render(
			<>
				<Venn sets={[]} />
				<Pyramid tiers={Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, label: `${i}` }))} />
				<CompareTable subjects={[]} attributes={[{ id: "a", label: "a", values: { z: 1 } }]} />
				<ImageOcclusion src="/a.png" alt="x" regions={[{ id: "p", x: 5, y: 5, width: 5, height: 5 }]} />
			</>,
		);
		expect(warn).not.toHaveBeenCalled();
	});

	it("stay quiet in a browser, where `process` does not exist", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		vi.stubGlobal("process", undefined);
		try {
			render(<Venn sets={[]} />);
		} finally {
			vi.unstubAllGlobals();
		}
		expect(warn).not.toHaveBeenCalled();
	});
});
