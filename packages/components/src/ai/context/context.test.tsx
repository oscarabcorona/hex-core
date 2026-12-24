import { render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContextMeter } from "./context.js";

describe("ContextMeter", () => {
	it("exposes a named meter with exact numbers", () => {
		render(<ContextMeter used={47_000} max={200_000} />);
		const meter = screen.getByRole("meter", { name: "Context window" });
		expect(meter).toHaveAttribute("aria-valuenow", "47000");
		expect(meter).toHaveAttribute("aria-valuemax", "200000");
		expect(meter).toHaveAttribute("aria-valuetext", "47,000 of 200,000 tokens, 23% used");
	});

	it("shows compact numbers that roll over to the next unit", () => {
		const { container } = render(<ContextMeter used={999_990} max={2_000_000} />);
		expect(container).toHaveTextContent("1M of 2M tokens");
	});

	it.each([
		[0.5, null],
		[0.75, "Filling up"],
		[0.9, "Almost full"],
		[1, "Almost full"],
		[1.1, "Over the limit"],
	])("at %d of the window it reads %s", (share, note) => {
		render(<ContextMeter used={share * 1000} max={1000} />);
		for (const text of ["Filling up", "Almost full", "Over the limit"]) {
			expect(screen.queryAllByText(text)).toHaveLength(text === note ? 1 : 0);
		}
	});

	it("honors custom thresholds", () => {
		render(<ContextMeter used={50} max={100} warningAt={0.2} dangerAt={0.5} />);
		expect(screen.getByText("Almost full")).toBeInTheDocument();
	});

	it("shows the real number over the limit but keeps the meter in range", () => {
		const { container } = render(<ContextMeter used={210_000} max={200_000} />);
		expect(container).toHaveTextContent("210K of 200K tokens · 105%");
		expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "200000");
	});

	it.each([
		[997, 1000, "99%"],
		[29, 100, "29%"],
		[1, 1000, "<1%"],
		[0, 1000, "0%"],
	])("rounds %d of %d to %s", (used, max, text) => {
		const { container } = render(<ContextMeter used={used} max={max} />);
		expect(container).toHaveTextContent(`· ${text}`);
	});

	it("survives an empty window and bad numbers", () => {
		render(<ContextMeter used={Number.NaN} max={0} />);
		expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "0 of 1 tokens, 0% used");
	});

	it("draws a part per segment, lists them, and drops empty ones", () => {
		const { container } = render(
			<ContextMeter
				used={300}
				max={1000}
				segments={[
					{ id: "a", label: "System", tokens: 100 },
					{ id: "b", label: "Messages", tokens: 200 },
					{ id: "c", label: "Nothing", tokens: 0 },
				]}
			/>,
		);
		const items = within(screen.getByRole("list", { name: "Context window by part" })).getAllByRole("listitem");
		expect(items.map((item) => item.textContent)).toEqual(["System 100", "Messages 200"]);
		expect(container.querySelector<HTMLElement>("[data-segment='b']")?.style.width).toBe("20%");
	});

	it.each([
		[0.4213, "$0.42"],
		[0.0042, "$0.0042"],
		[0.00001, "<$0.0001"],
		[0, "$0.00"],
	])("formats a cost of %d as %s", (cost, text) => {
		render(<ContextMeter used={1} max={2} cost={cost} />);
		expect(screen.getByText(text)).toBeInTheDocument();
	});

	it("shows no cost unless given, and honors the currency", () => {
		const { container, rerender } = render(<ContextMeter used={1} max={2} />);
		expect(container).not.toHaveTextContent("Cost");
		rerender(<ContextMeter used={1} max={2} cost={3} currency="EUR" />);
		expect(container).toHaveTextContent("€3.00");
	});

	it("can be translated", () => {
		const { container } = render(
			<ContextMeter
				used={95}
				max={100}
				cost={1}
				locale="es"
				label="Contexto"
				segments={[{ id: "a", label: "Sistema", tokens: 95 }]}
				labels={{
					usage: (used, max) => (
						<>
							{used} de {max} tokens
						</>
					),
					valueText: (used, max, percent) => `${used} de ${max} tokens, ${percent} en uso`,
					danger: "Casi lleno",
					parts: (label) => `${label} por parte`,
					cost: "Costo",
				}}
			/>,
		);
		expect(container).toHaveTextContent("95 de 100 tokens · 95%");
		expect(screen.getByText("Casi lleno")).toBeInTheDocument();
		expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "95 de 100 tokens, 95% en uso. Casi lleno");
		expect(screen.getByRole("list", { name: "Contexto por parte" })).toBeInTheDocument();
		expect(container).toHaveTextContent(/Costo 1/);
	});

	it("renders on the server and forwards ref and className", () => {
		expect(renderToString(<ContextMeter used={1} max={2} />)).toContain('role="meter"');
		const ref = createRef<HTMLDivElement>();
		render(<ContextMeter ref={ref} className="mine" used={1} max={2} />);
		expect(ref.current).toHaveClass("mine");
	});
});
