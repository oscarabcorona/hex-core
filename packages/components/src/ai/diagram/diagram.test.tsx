import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Diagram } from "./diagram.js";

const renderMock = vi.fn();
const initializeMock = vi.fn();
// Toggled per test: Mermaid 13 is detected by its `renderSync` export.
const mermaidModule: { default: Record<string, unknown> } = {
	default: {
		initialize: (...args: unknown[]) => initializeMock(...args),
		render: (...args: unknown[]) => renderMock(...args),
	},
};

vi.mock("mermaid", () => mermaidModule);

describe("Diagram", () => {
	beforeEach(() => {
		renderMock.mockReset();
		initializeMock.mockReset();
		delete mermaidModule.default.renderSync;
	});

	it("renders the container with data-hex-diagram once mermaid resolves", async () => {
		renderMock.mockResolvedValue({ svg: "<svg data-mock-svg></svg>" });
		const { container } = render(<Diagram>{"flowchart LR\n  A --> B"}</Diagram>);
		await waitFor(() => {
			const el = container.querySelector("[data-hex-diagram]");
			expect(el?.innerHTML).toContain("data-mock-svg");
		});
	});

	it("forwards the theme attribute", async () => {
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		const { container } = render(<Diagram theme="dark">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => {
			expect(container.querySelector("[data-hex-diagram]")).not.toBeNull();
		});
		expect(container.querySelector("[data-hex-diagram]")).toHaveAttribute("data-theme", "dark");
	});

	it("pins the layout and look on Mermaid 11 and 12", async () => {
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		render(<Diagram>{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => {
			expect(initializeMock).toHaveBeenCalledWith(
				expect.objectContaining({
					layout: "dagre",
					look: "classic",
					flowchart: { wrappingWidth: 200, minNodeWidth: 0 },
					securityLevel: "strict",
				}),
			);
		});
	});

	it("maps default and dark to the v12 palettes on Mermaid 13", async () => {
		mermaidModule.default.renderSync = vi.fn();
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		render(<Diagram>{"graph TD; A-->B"}</Diagram>);
		render(<Diagram theme="dark">{"graph TD; A-->B"}</Diagram>);
		render(<Diagram theme="forest">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(initializeMock).toHaveBeenCalledTimes(3));
		const themes = initializeMock.mock.calls.map((call) => (call[0] as { theme: string }).theme);
		expect(themes).toEqual(["classic", "classic-dark", "forest"]);
		const config = initializeMock.mock.calls[0][0] as Record<string, unknown>;
		expect(config).not.toHaveProperty("look");
		expect(config).toMatchObject({
			securityLevel: "strict",
			fontFamily: '"trebuchet ms", verdana, arial, sans-serif',
			flowchart: { wrappingWidth: 200, minNodeWidth: 0, curve: "basis" },
		});
	});

	it("names an unnamed SVG from its diagram type, or from the label prop", async () => {
		renderMock.mockResolvedValue({ svg: '<svg role="img" aria-roledescription="flowchart"></svg>' });
		const { container } = render(<Diagram>{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(container.querySelector("svg")).toHaveAttribute("aria-label", "flowchart diagram"));

		const labelled = render(<Diagram label="Retrieval pipeline">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() =>
			expect(labelled.container.querySelector("svg")).toHaveAttribute("aria-label", "Retrieval pipeline"),
		);

		labelled.rerender(<Diagram label="Updated pipeline">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() =>
			expect(labelled.container.querySelector("svg")).toHaveAttribute("aria-label", "Updated pipeline"),
		);
	});

	it("keeps the name from an accTitle in the source", async () => {
		renderMock.mockResolvedValue({
			svg: '<svg role="img" aria-labelledby="d-title"><title id="d-title">From source</title></svg>',
		});
		const { container } = render(<Diagram label="Ignored">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
		expect(container.querySelector("svg")).not.toHaveAttribute("aria-label");
	});

	it("renders an error fallback and calls onError on parse failure", async () => {
		renderMock.mockRejectedValue(new Error("Parse error: unexpected token"));
		const onError = vi.fn();
		render(<Diagram onError={onError}>{"not valid mermaid"}</Diagram>);
		await waitFor(() => {
			expect(screen.getByRole("alert")).toBeInTheDocument();
		});
		expect(screen.getByText("Diagram failed to render")).toBeInTheDocument();
		expect(screen.getByText(/Parse error/)).toBeInTheDocument();
		expect(onError).toHaveBeenCalledWith("Parse error: unexpected token");
	});

	it("initializes mermaid with strict securityLevel", async () => {
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		render(<Diagram>{"flowchart LR; A-->B"}</Diagram>);
		await waitFor(() => expect(initializeMock).toHaveBeenCalled());
		const initCall = initializeMock.mock.calls[0][0] as { securityLevel: string };
		expect(initCall.securityLevel).toBe("strict");
	});

	it("uses the provided id, falling back to a generated one otherwise", async () => {
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		render(<Diagram id="custom-id">{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(renderMock).toHaveBeenCalled());
		expect(renderMock.mock.calls[0][0]).toBe("custom-id");

		renderMock.mockClear();
		renderMock.mockResolvedValue({ svg: "<svg/>" });
		render(<Diagram>{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(renderMock).toHaveBeenCalled());
		// useId-derived ID with mermaid-incompatible chars stripped. Format
		// varies by React renderer (":r0:" in DOM, "_r_0_" in SSR/test).
		expect(renderMock.mock.calls[0][0]).toMatch(/^hex-diagram-[\w-]+$/);
	});

	it("keeps its name when a broken source goes back to the working one", async () => {
		renderMock.mockImplementation((_id: string, source: string) =>
			source === "broken"
				? Promise.reject(new Error("Parse error"))
				: Promise.resolve({ svg: '<svg aria-roledescription="flowchart"></svg>' }),
		);
		const { container, rerender } = render(<Diagram>{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(container.querySelector("svg")).toHaveAttribute("aria-label", "flowchart diagram"));
		rerender(<Diagram>{"broken"}</Diagram>);
		await screen.findByRole("alert");
		rerender(<Diagram>{"graph TD; A-->B"}</Diagram>);
		await waitFor(() => expect(container.querySelector("svg")).toHaveAttribute("aria-label", "flowchart diagram"));
	});
});
