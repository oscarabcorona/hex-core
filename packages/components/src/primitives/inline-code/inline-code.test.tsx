import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { InlineCode } from "./inline-code.js";

describe("InlineCode", () => {
	it("renders its text in a code element within a sentence", () => {
		render(<p>Run <InlineCode>pnpm build</InlineCode> now</p>);
		expect(screen.getByText("pnpm build").tagName).toBe("CODE");
		expect(screen.getByRole("paragraph")).toHaveTextContent("Run pnpm build now");
	});

	it("passes the ref, attributes and classes", () => {
		const ref = React.createRef<HTMLElement>();
		render(<InlineCode ref={ref} id="flag" translate="no" className="text-xs">--watch</InlineCode>);
		expect(ref.current).toHaveAttribute("id", "flag");
		expect(ref.current).toHaveAttribute("translate", "no");
		expect(ref.current).toHaveClass("text-xs");
		expect(ref.current).not.toHaveClass("text-[0.875em]");
	});
});
