import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Citation } from "./citation.js";

describe("Citation", () => {
	it("is plain text without a url", async () => {
		const { container } = render(<Citation title="auth.md" page={3} className="mine" />);
		expect(screen.getByText("auth.md")).toBeInTheDocument();
		expect(screen.getByText("p.3")).toBeInTheDocument();
		expect(container.firstElementChild).toHaveClass("mine");
		expect(screen.queryByRole("link")).toBeNull();
		await userEvent.tab();
		expect(document.body).toHaveFocus();
	});

	it("is a link in a new tab that the keyboard can reach", async () => {
		render(<Citation title="Spec" url="https://example.com/spec" index={1} />);
		const link = screen.getByRole("link", { name: "[1] Spec" });
		expect(link).toHaveAttribute("href", "https://example.com/spec");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noreferrer noopener");
		await userEvent.tab();
		expect(link).toHaveFocus();
	});

	it("shows the number in place of the icon, also when it is 0", () => {
		const { container, rerender } = render(<Citation title="Spec" />);
		expect(container.querySelector("svg")).not.toBeNull();
		rerender(<Citation title="Spec" index={0} />);
		expect(container.querySelector("svg")).toBeNull();
		expect(screen.getByText("[0]")).toBeInTheDocument();
	});

	it("renders extra content after the title", () => {
		render(<Citation title="Spec">92%</Citation>);
		expect(screen.getByText("92%")).toBeInTheDocument();
	});

	it.each(["javascript:alert(1)", " java\nscript:alert(1)", "data:text/html,x"])("does not link to %j", (url) => {
		const { container } = render(<Citation title="Spec" url={url} />);
		expect(screen.getByText("Spec")).toBeInTheDocument();
		expect(container.querySelector("a")).toBeNull();
	});
});
