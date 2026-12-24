import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Trace, type TraceSpan } from "./trace.js";

const SPANS: TraceSpan[] = [
	{
		id: "run",
		name: "support-agent",
		kind: "agent",
		startMs: 0,
		durationMs: 2000,
		children: [
			{ id: "search", name: "searchDocs", kind: "tool", startMs: 500, durationMs: 500, detail: "6 hits" },
			{ id: "draft", name: "Draft answer", kind: "model", state: "error", startMs: 1000, durationMs: 1000 },
		],
	},
];

describe("Trace", () => {
	it("nests child spans in a list inside their parent", () => {
		render(<Trace label="Run" spans={SPANS} />);
		const root = screen.getByRole("list", { name: "Run" });
		const inner = within(root).getByRole("list", { name: "Inside support-agent" });
		expect(within(inner).getAllByRole("listitem")).toHaveLength(2);
	});

	it("counts nested spans and failures and shows the total time", () => {
		render(<Trace spans={SPANS} />);
		expect(screen.getByText(/3 spans/)).toHaveTextContent("3 spans · 1 failed · 2.0s");
	});

	it("says the kind, duration and start in words", () => {
		render(<Trace spans={SPANS} />);
		expect(screen.getByRole("button", { name: "Tool call: searchDocs" })).toBeInTheDocument();
		expect(screen.getByText("500ms", { exact: false, selector: "span.text-end" })).toHaveTextContent("500ms, started at 500ms");
		expect(screen.getByText("Failed 1.0s")).toBeInTheDocument();
	});

	it("places each bar on the shared time axis", () => {
		const { container } = render(<Trace spans={SPANS} totalMs={4000} />);
		const widths = [...container.querySelectorAll<HTMLElement>("[data-trace-bar]")].map((bar) => bar.style.width);
		expect(widths).toEqual(["50%", "12.5%", "25%"]);
	});

	it("stretches a running span to the end and draws no bar for a pending one", () => {
		const { container } = render(
			<Trace
				totalMs={1000}
				spans={[
					{ id: "a", name: "a", state: "running", startMs: 250 },
					{ id: "b", name: "b", state: "pending", startMs: 0 },
				]}
			/>,
		);
		const bars = container.querySelectorAll<HTMLElement>("[data-trace-bar]");
		expect(bars).toHaveLength(1);
		expect(bars[0]?.style.width).toBe("75%");
		expect(screen.getByText("Running")).toBeInTheDocument();
		expect(screen.getByText("Pending")).toBeInTheDocument();
	});

	it("survives bad and empty timing", () => {
		const { container } = render(<Trace spans={[{ id: "a", name: "a", startMs: Number.NaN, durationMs: -5 }]} />);
		expect(container.querySelector<HTMLElement>("[data-trace-bar]")?.style.width).toBe("0%");
		expect(screen.getByText(/1 span /)).toHaveTextContent("1 span · 0ms");
	});

	it.each([
		[999.6, "1.0s"],
		[59_960, "1m 00s"],
		[125_000, "2m 05s"],
	])("formats %d ms as %s", (ms, text) => {
		render(<Trace spans={[{ id: "a", name: "a", startMs: 0, durationMs: ms }]} />);
		expect(screen.getByText(/1 span /)).toHaveTextContent(text);
	});

	it.each(["llm", "constructor"])("draws a span of the unknown kind %s as a step", (kind) => {
		const spans: TraceSpan[] = [{ id: "a", name: "a", startMs: 0, durationMs: 1, detail: "x" }];
		for (const span of spans) Object.assign(span, { kind });
		render(<Trace spans={spans} />);
		expect(screen.getByRole("button", { name: "Step: a" })).toBeInTheDocument();
	});

	it("can be translated", () => {
		const { container } = render(
			<Trace
				spans={[...SPANS, { id: "x", name: "x", state: "running", startMs: 0, durationMs: 5 }]}
				labels={{
					kinds: { agent: "Agente", model: "Modelo", tool: "Herramienta", retrieval: "Búsqueda", step: "Paso" },
					count: (spans) => `${spans} tramos`,
					failures: (errors) => `${errors} con error`,
					failed: "Falló",
					runningSoFar: "hasta ahora",
					startedAt: (time) => `empezó en ${time}`,
					inside: (name) => `Dentro de ${name}`,
				}}
			/>,
		);
		expect(screen.getByText(/4 tramos/)).toHaveTextContent("4 tramos · 1 con error · 2.0s");
		expect(screen.getByRole("button", { name: "Herramienta: searchDocs" })).toBeInTheDocument();
		expect(screen.getByRole("list", { name: "Dentro de support-agent" })).toBeInTheDocument();
		expect(screen.getByText("Falló 1.0s")).toBeInTheDocument();
		expect(container).toHaveTextContent("5ms hasta ahora, empezó en 0ms");
	});

	it("collapses and expands with the keyboard", async () => {
		const onChange = vi.fn();
		render(<Trace spans={SPANS} onCollapsedIdsChange={onChange} />);
		const button = screen.getByRole("button", { name: "Agent: support-agent" });
		expect(button).toHaveAttribute("aria-expanded", "true");
		await userEvent.tab();
		expect(button).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("searchDocs")).toBeNull();
		expect(onChange).toHaveBeenLastCalledWith(["run"]);
		await userEvent.keyboard(" ");
		expect(screen.getByText("searchDocs")).toBeInTheDocument();
		expect(onChange).toHaveBeenLastCalledWith([]);
	});

	it("honors defaultCollapsedIds", () => {
		render(<Trace spans={SPANS} defaultCollapsedIds={["search"]} />);
		expect(screen.queryByText("6 hits")).toBeNull();
		expect(screen.getByText("searchDocs")).toBeInTheDocument();
	});

	it("leaves controlled state to the parent", async () => {
		const onChange = vi.fn();
		render(<Trace spans={SPANS} collapsedIds={[]} onCollapsedIdsChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Agent: support-agent" }));
		expect(onChange).toHaveBeenCalledWith(["run"]);
		expect(screen.getByText("searchDocs")).toBeInTheDocument();
	});

	it("gives a span with nothing inside no button", () => {
		render(<Trace spans={[{ id: "a", name: "Leaf", startMs: 0, durationMs: 1 }]} />);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("forwards ref, className and attributes", () => {
		const ref = createRef<HTMLDivElement>();
		render(<Trace ref={ref} className="mine" id="t" spans={[]} />);
		expect(ref.current).toHaveClass("mine");
		expect(ref.current).toHaveAttribute("id", "t");
	});

	it("reads null children, as some backends send, as none", () => {
		const spans: TraceSpan[] = JSON.parse('[{"id":"a","name":"Leaf","startMs":0,"children":null}]');
		render(<Trace spans={spans} />);
		expect(screen.getByText("Leaf")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
