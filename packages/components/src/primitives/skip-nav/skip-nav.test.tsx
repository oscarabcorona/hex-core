import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SkipNavLink, SkipNavTarget } from "./skip-nav.js";

describe("SkipNav", () => {
	it("links to the target with matching default ids", () => {
		render(
			<>
				<SkipNavLink />
				<SkipNavTarget>Main</SkipNavTarget>
			</>,
		);
		const link = screen.getByRole("link", { name: "Skip to main content" });
		expect(link).toHaveAttribute("href", `#${screen.getByText("Main").id}`);
	});

	it("is the first tab stop, and the target is not a tab stop but can take focus", async () => {
		render(
			<>
				<SkipNavLink />
				<SkipNavTarget>
					Main <button type="button">Inside</button>
				</SkipNavTarget>
			</>,
		);
		await userEvent.tab();
		expect(screen.getByRole("link")).toHaveFocus();
		await userEvent.tab();
		expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
		const target = screen.getByText("Main");
		target.focus();
		expect(target).toHaveFocus();
	});

	it("accepts a custom id, text, ref and className", () => {
		const link = React.createRef<HTMLAnchorElement>();
		const target = React.createRef<HTMLDivElement>();
		render(
			<>
				<SkipNavLink ref={link} targetId="results" className="extra">
					Skip to results
				</SkipNavLink>
				<SkipNavTarget ref={target} id="results" className="wide" />
			</>,
		);
		expect(link.current).toHaveAttribute("href", "#results");
		expect(link.current).toHaveClass("extra");
		expect(link.current).toHaveAccessibleName("Skip to results");
		expect(target.current).toHaveAttribute("id", "results");
		expect(target.current).toHaveClass("wide");
	});

	it("renders on the server", () => {
		expect(renderToString(<SkipNavLink />)).toContain("Skip to main content");
	});
});
