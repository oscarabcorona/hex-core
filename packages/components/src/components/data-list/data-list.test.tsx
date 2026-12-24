import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { DataList, DataListItem, DataListLabel, DataListValue } from "./data-list.js";

describe("DataList", () => {
	it("ties each value to its label with dl, dt and dd", () => {
		render(
			<DataList data-testid="list">
				<DataListItem>
					<DataListLabel>Plan</DataListLabel>
					<DataListValue>Team</DataListValue>
				</DataListItem>
			</DataList>,
		);
		expect(screen.getByTestId("list").tagName).toBe("DL");
		const term = screen.getByRole("term");
		const value = screen.getByRole("definition");
		expect(term).toHaveTextContent("Plan");
		expect(value).toHaveTextContent("Team");
		expect(term.parentElement).toBe(value.parentElement);
		expect(term.parentElement?.tagName).toBe("DIV");
	});

	it.each(["horizontal", "vertical", "grid"] as const)("exposes the %s layout to its parts", (layout) => {
		render(<DataList data-testid="list" layout={layout} />);
		expect(screen.getByTestId("list")).toHaveAttribute("data-layout", layout);
	});

	it("defaults to the horizontal layout", () => {
		render(<DataList data-testid="list" />);
		expect(screen.getByTestId("list")).toHaveAttribute("data-layout", "horizontal");
	});

	it("selects the whole value only when asked", () => {
		render(
			<dl>
				<DataListValue selectAll>id_1</DataListValue>
				<DataListValue>plain</DataListValue>
			</dl>,
		);
		expect(screen.getByText("id_1")).toHaveClass("select-all");
		expect(screen.getByText("plain")).not.toHaveClass("select-all");
	});

	it("passes refs and class names on every part", () => {
		const list = React.createRef<HTMLDListElement>();
		const item = React.createRef<HTMLDivElement>();
		const label = React.createRef<HTMLElement>();
		const value = React.createRef<HTMLElement>();
		render(
			<DataList ref={list} className="own">
				<DataListItem ref={item} className="own">
					<DataListLabel ref={label} className="own">L</DataListLabel>
					<DataListValue ref={value} className="own">V</DataListValue>
				</DataListItem>
			</DataList>,
		);
		for (const ref of [list, item, label, value]) expect(ref.current).toHaveClass("own");
	});
});
