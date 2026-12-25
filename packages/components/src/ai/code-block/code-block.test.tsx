// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CodeBlock, type CodeBlockProps } from "./code-block.js";

// Shiki unpacks its engine with Blob.stream(), which the test DOM lacks.
beforeAll(() => {
	vi.stubGlobal(
		"Blob",
		class {
			constructor(readonly parts: ArrayBuffer[]) {}
			stream() {
				return new Response(this.parts[0]).body;
			}
		},
	);
});

/** Renders the async component the way a server does: call it, then await it. */
async function open(props: CodeBlockProps) {
	return render(await CodeBlock(props));
}

describe("CodeBlock", () => {
	it("shows the highlighted code under a label", async () => {
		const { container } = await open({ code: "const a = 1;", language: "ts" });
		expect(container.querySelector("pre")).toHaveTextContent("const a = 1;");
		expect(container.querySelector("[style*='--shiki-dark']")).not.toBeNull();
		expect(screen.getByText("ts")).toBeInTheDocument();
	});

	it("picks the language from the label", async () => {
		const { container } = await open({ code: "npm i shiki", label: "npm" });
		expect(screen.getByText("npm", { selector: "span.text-xs" })).toBeInTheDocument();
		// Plain text has no colors.
		expect(container.querySelector("code span[style]")).not.toBeNull();
	});

	it("shows code that looks like HTML as text", async () => {
		const { container } = await open({ code: "<img src=x onerror=alert(1)>" });
		expect(container.querySelector("img")).toBeNull();
		expect(container.querySelector("pre")).toHaveTextContent("<img src=x onerror=alert(1)>");
	});

	it("brings the rules for its own colors", async () => {
		const { container } = await open({ code: "x", className: "mine" });
		expect(container.firstElementChild).toHaveClass("mine");
		expect(container.querySelector("[data-shiki]")).toHaveClass(
			"[&_span]:text-[color:var(--shiki-light)]",
			"dark:[&_span]:text-[color:var(--shiki-dark)]",
		);
	});
});

describe("CodeBlock copy button", () => {
	afterEach(() => vi.restoreAllMocks());

	it("copies the code with the keyboard and says so", async () => {
		const user = userEvent.setup();
		const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
		await open({ code: "npm i shiki", label: "npm" });
		// The code comes with a tab stop of its own, so that it can be scrolled.
		await user.tab();
		expect(screen.getByRole("button", { name: "Copy code" })).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(await screen.findByRole("button", { name: "Copied" })).toHaveFocus();
		expect(write).toHaveBeenCalledWith("npm i shiki");
	});

	it("says when copying failed, then offers it again", async () => {
		const user = userEvent.setup();
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
		await open({ code: "x" });
		await user.click(screen.getByRole("button", { name: "Copy code" }));
		expect(await screen.findByRole("button", { name: "Copy failed" })).toBeInTheDocument();
		await waitFor(() => expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument(), {
			timeout: 2500,
		});
	});
});

describe("CodeBlock on React 18", () => {
	afterEach(() => {
		vi.doUnmock("react");
		vi.resetModules();
	});

	it("loads without `cache` and shows plain code, since it can't await there", async () => {
		vi.resetModules();
		vi.doMock("react", () => {
			const { cache: _cache, use: _use, ...react18 } = React;
			return react18;
		});
		const { CodeBlock: OldCodeBlock } = await import("./code-block.js");
		const element = OldCodeBlock({ code: "<b>x</b>", label: "html" });
		if (element instanceof Promise) throw new Error("React 18 can't render a promise");
		const { container } = render(element);
		expect(container.querySelector("pre")?.textContent).toBe("<b>x</b>");
		expect(screen.getByRole("button", { name: "Copy code" })).toBeInTheDocument();
	});
});
