import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Stat, StatGroup, StatHelp, StatLabel, StatTrend, StatValue } from "./stat.js";

describe("Stat", () => {
	it("ties the value, trend and help text to the label", () => {
		render(
			<Stat data-testid="stat">
				<StatLabel>Revenue</StatLabel>
				<StatValue>$10</StatValue>
				<StatTrend direction="up">12%</StatTrend>
				<StatHelp>Since May</StatHelp>
			</Stat>,
		);
		expect(screen.getByTestId("stat").tagName).toBe("DL");
		expect(screen.getByRole("term")).toHaveTextContent("Revenue");
		expect(screen.getAllByRole("definition").map((part) => part.textContent)).toEqual([
			"$10",
			"Up 12%",
			"Since May",
		]);
	});

	it.each([
		["up", "Up"],
		["down", "Down"],
		["flat", "No change"],
	] as const)("says the %s direction in words, visibly when alone", (direction, word) => {
		render(
			<dl>
				<StatTrend direction={direction} data-testid="alone" />
				<StatTrend direction={direction} data-testid="amount">5%</StatTrend>
			</dl>,
		);
		expect(screen.getByTestId("alone")).toHaveTextContent(word);
		expect(screen.getByTestId("alone").querySelector(".sr-only")).toBeNull();
		expect(screen.getByTestId("amount")).toHaveTextContent(`${word} 5%`);
		expect(screen.getByTestId("amount").querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("translates the direction word", () => {
		render(<dl><StatTrend direction="down" directionLabel="Gesunken um" data-testid="t">5%</StatTrend></dl>);
		expect(screen.getByTestId("t")).toHaveTextContent("Gesunken um 5%");
	});

	it("separates good and bad from up and down", () => {
		render(
			<dl>
				<StatTrend direction="down" data-testid="bad" />
				<StatTrend direction="down" sentiment="positive" data-testid="good" />
			</dl>,
		);
		expect(screen.getByTestId("bad")).toHaveClass("text-destructive");
		expect(screen.getByTestId("good")).not.toHaveClass("text-destructive");
	});

	it("names the group", () => {
		render(<StatGroup aria-label="This month"><Stat /></StatGroup>);
		expect(screen.getByRole("group", { name: "This month" })).toBeInTheDocument();
	});

	it("passes refs and class names on every part", () => {
		const refs = {
			group: React.createRef<HTMLDivElement>(),
			stat: React.createRef<HTMLDListElement>(),
			label: React.createRef<HTMLElement>(),
			value: React.createRef<HTMLElement>(),
			trend: React.createRef<HTMLElement>(),
			help: React.createRef<HTMLElement>(),
		};
		render(
			<StatGroup ref={refs.group} className="own">
				<Stat ref={refs.stat} className="own">
					<StatLabel ref={refs.label} className="own" />
					<StatValue ref={refs.value} className="own" />
					<StatTrend ref={refs.trend} direction="flat" className="own" />
					<StatHelp ref={refs.help} className="own" />
				</Stat>
			</StatGroup>,
		);
		for (const ref of Object.values(refs)) expect(ref.current).toHaveClass("own");
	});
});
