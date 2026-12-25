import { render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageDiff } from "./message-diff.js";

/**
 * Lists the marked text of one side.
 * @returns The text of each mark, in order.
 */
function marks(container: HTMLElement, side: "left" | "right"): string[] {
	return [...container.querySelectorAll(`[data-side='${side}'] mark`)].map((mark) => mark.textContent ?? "");
}

/**
 * Compares two plain texts.
 * @returns The container of the render.
 */
function renderTexts(left: string, right: string) {
	return render(<MessageDiff left={{ label: "A", content: left }} right={{ label: "B", content: right }} />).container;
}

describe("MessageDiff", () => {
	it("names the pair and each answer", () => {
		render(<MessageDiff left={{ label: "Model A", content: "x", meta: "1.2s" }} right={{ label: "Model B", content: "y" }} />);
		const group = screen.getByRole("group", { name: "Compare answers" });
		const figures = within(group).getAllByRole("figure");
		expect(figures).toHaveLength(2);
		expect(figures[0]).toHaveTextContent("Model A1.2sx");
		expect(figures[1]).toHaveTextContent("Model By");
	});

	it("marks only the words that differ", () => {
		const container = renderTexts("Give 30 days of notice.", "Give 60 days of notice.");
		expect(marks(container, "left")).toEqual(["30"]);
		expect(marks(container, "right")).toEqual(["60"]);
	});

	it("marks words that were added in the middle and at the end, as one run", () => {
		const container = renderTexts("Send notice today", "Send written notice today or by next Friday");
		expect(marks(container, "left")).toEqual([]);
		expect(marks(container, "right")).toEqual(["written", "or by next Friday"]);
	});

	it("keeps the original text, white space included", () => {
		const left = "  One\n\ntwo,  three… cuatro ñandú 你好\n";
		const right = "One two; three";
		const container = renderTexts(left, right);
		expect(container.querySelector("[data-side='left'] [data-role]")?.textContent).toBe(left);
		expect(container.querySelector("[data-side='right'] [data-role]")?.textContent).toBe(right);
	});

	it("marks nothing for equal texts and everything for unrelated ones", () => {
		expect(marks(renderTexts("same words", "same words"), "left")).toEqual([]);
		expect(marks(renderTexts("alpha beta", "gamma"), "left")).toEqual(["alpha beta"]);
		expect(marks(renderTexts("", "gamma"), "right")).toEqual(["gamma"]);
	});

	it("compares very long texts by line", () => {
		const lines = (word: string) => Array.from({ length: 400 }, (_, i) => `${word}${i} a b c d e f`).join("\n");
		const container = renderTexts(`${lines("x")}\nshared\n${lines("y")}`, `${lines("p")}\nshared\n${lines("q")}`);
		expect(marks(container, "left")).toHaveLength(2);
		expect(marks(container, "left").join("")).not.toContain("shared");
	});

	it("can turn marking off", () => {
		const { container } = render(
			<MessageDiff highlight={false} left={{ label: "A", content: "one" }} right={{ label: "B", content: "two" }} />,
		);
		expect(container.querySelector("mark")).toBeNull();
		expect(container).toHaveTextContent("one");
	});

	it("shows rendered content as it is", () => {
		const { container } = render(
			<MessageDiff left={{ label: "A", content: <strong>one</strong> }} right={{ label: "B", content: "two" }} />,
		);
		expect(screen.getByText("one").tagName).toBe("STRONG");
		expect(container.querySelector("mark")).toBeNull();
	});

	it("renders footers", () => {
		render(
			<MessageDiff
				left={{ label: "A", content: "one", footer: <button type="button">Prefer A</button> }}
				right={{ label: "B", content: "two" }}
			/>,
		);
		expect(screen.getByRole("button", { name: "Prefer A" })).toBeInTheDocument();
	});

	it("renders on the server and forwards ref, className and name", () => {
		const sides = { left: { label: "A", content: "one" }, right: { label: "B", content: "two" } };
		expect(renderToString(<MessageDiff {...sides} />)).toContain("<mark");
		const ref = createRef<HTMLDivElement>();
		render(<MessageDiff ref={ref} className="mine" aria-label="Runs 1 and 2" {...sides} />);
		expect(screen.getByRole("group", { name: "Runs 1 and 2" })).toBe(ref.current);
		expect(ref.current).toHaveClass("mine");
	});

	it("marks characters, not whole sentences, in scripts without spaces", () => {
		const container = renderTexts("这个计划每十二个月自动续订一次", "这个计划每二十四个月自动续订一次");
		expect(marks(container, "left").join("").length).toBeLessThanOrEqual(2);
		expect(marks(container, "right").join("").length).toBeLessThanOrEqual(3);
		expect(marks(renderTexts("データを保存", "データを削除"), "right")).toEqual(["削除"]);
	});

	it.each([
		["a skin tone", "👍🏽", "👍🏿"],
		["a joined emoji", "👩‍💻", "👩‍🚀"],
		["a flag", "🇬🇹", "🇬🇧"],
		["a vowel sign", "कि", "की"],
		["a combining accent", "cafe\u0301", "cafe"],
	])("never starts a mark inside a character: %s", (_name, left, right) => {
		const container = renderTexts(`ok ${left} ok`, `ok ${right} ok`);
		expect(marks(container, "left")).toEqual([left]);
		expect(marks(container, "right")).toEqual([right]);
	});
});
