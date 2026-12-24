import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Heading, Lead, Muted, Prose, Text } from "./typography.js";

describe("Typography", () => {
	it.each([1, 2, 3, 4, 5, 6] as const)("renders a level %i heading", (level) => {
		render(<Heading level={level}>Billing</Heading>);
		expect(screen.getByRole("heading", { name: "Billing", level })).toBeInTheDocument();
	});

	it("keeps the level when the size changes, and the size when the level changes", () => {
		render(
			<>
				<Heading level={2} size="sm">Small</Heading>
				<Heading level={5} size="sm">Deep</Heading>
				<Heading level={2}>Usual</Heading>
			</>,
		);
		const small = screen.getByRole("heading", { name: "Small", level: 2 });
		expect(small.className).toBe(screen.getByRole("heading", { name: "Deep", level: 5 }).className);
		expect(small.className).not.toBe(screen.getByRole("heading", { name: "Usual", level: 2 }).className);
	});

	it("renders text as a paragraph unless told otherwise", () => {
		render(
			<>
				<Text>Copy</Text>
				<Text as="span">Inline</Text>
			</>,
		);
		expect(screen.getByText("Copy").tagName).toBe("P");
		expect(screen.getByText("Inline").tagName).toBe("SPAN");
	});

	it("renders the lead and muted presets as paragraphs with distinct styles", () => {
		render(
			<>
				<Lead>Intro</Lead>
				<Muted>Note</Muted>
			</>,
		);
		expect(screen.getByText("Intro").tagName).toBe("P");
		expect(screen.getByText("Intro").className).not.toBe(screen.getByText("Note").className);
	});

	it("renders rich content untouched inside prose", () => {
		render(
			<Prose data-testid="prose">
				<h2>Setup</h2>
				<ul>
					<li>One</li>
				</ul>
			</Prose>,
		);
		expect(screen.getByTestId("prose").innerHTML).toBe("<h2>Setup</h2><ul><li>One</li></ul>");
	});

	it("passes refs and merges classes", () => {
		const heading = React.createRef<HTMLHeadingElement>();
		const text = React.createRef<HTMLParagraphElement>();
		const prose = React.createRef<HTMLDivElement>();
		render(
			<>
				<Heading ref={heading} className="mt-9">A</Heading>
				<Text ref={text} className="text-xs">B</Text>
				<Prose ref={prose} className="max-w-none">C</Prose>
			</>,
		);
		expect(heading.current).toHaveClass("mt-9");
		expect(text.current).toHaveClass("text-xs");
		expect(text.current).not.toHaveClass("text-base");
		expect(prose.current).not.toHaveClass("max-w-[65ch]");
	});
});
