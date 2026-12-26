import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Message } from "./message.js";
import { messageSchema } from "./message.schema.js";

describe("Message", () => {
	it.each(["user", "assistant", "system", "tool"] as const)("renders a %s turn tagged with its role", (role) => {
		render(<Message role={role}>Hello</Message>);
		expect(screen.getByText("Hello")).toHaveAttribute("data-role", role);
	});

	it("passes className and other attributes to the row", () => {
		render(
			<Message role="user" className="px-8" id="m1" aria-label="Your message">
				Hello
			</Message>,
		);
		const row = screen.getByLabelText("Your message");
		expect(row).toHaveClass("px-8");
		expect(row).not.toHaveClass("px-4");
		expect(row).toHaveAttribute("id", "m1");
	});

	it("sets the user's bubble apart with an edge, and keeps its links readable", () => {
		render(<Message role="user">Hello</Message>);
		expect(screen.getByText("Hello")).toHaveClass("ring-1", "ring-primary/25", "[&_a]:text-foreground");
	});

	it("stacks its content instead of laying it out in columns", () => {
		render(
			<Message role="assistant">
				Hello <strong>big</strong> world
			</Message>,
		);
		expect(screen.getByText("big").parentElement).not.toHaveClass("flex");
	});

	it("documents an avatar layout without the stacking margin, which Tailwind 3 puts above the text", () => {
		const example = messageSchema.examples.find(({ title }) => /avatar/i.test(title));
		const className = /className="([^"]+)"/.exec(example?.code ?? "")?.[1];
		render(
			<Message role="assistant" className={className}>
				Hello
			</Message>,
		);
		expect(screen.getByText("Hello")).toHaveClass("flex");
		expect(screen.getByText("Hello")).not.toHaveClass("space-y-2");
	});

	it("wraps long words and keeps the line breaks of plain text", () => {
		render(<Message role="user">{"line one\nline two"}</Message>);
		const row = screen.getByText(/line one/);
		expect(row).toHaveClass("break-words", "min-w-0", "whitespace-pre-wrap");
	});

	it("leaves white space to the content when it is not plain text", () => {
		render(
			<Message role="assistant">
				<p>Rendered</p>
			</Message>,
		);
		expect(screen.getByText("Rendered").parentElement).not.toHaveClass("whitespace-pre-wrap");
	});

	it("keeps the controls inside it in the tab order", () => {
		render(
			<Message role="assistant">
				<button type="button">Copy</button>
			</Message>,
		);
		screen.getByRole("button", { name: "Copy" }).focus();
		expect(screen.getByRole("button", { name: "Copy" })).toHaveFocus();
	});
});
