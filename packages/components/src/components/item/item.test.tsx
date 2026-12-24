import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemLink,
	ItemMedia,
	ItemTitle,
} from "./item.js";

describe("Item", () => {
	it("makes one list item per row and skips empty children", () => {
		const hidden = false;
		render(
			<ItemGroup aria-label="Projects">
				<Item>Atlas</Item>
				{hidden && <Item>Hidden</Item>}
				{["Borealis", "Cygnus"].map((name) => (
					<Item key={name}>{name}</Item>
				))}
			</ItemGroup>,
		);
		const list = screen.getByRole("list", { name: "Projects" });
		const rows = within(list).getAllByRole("listitem");
		expect(rows.map((row) => row.textContent)).toEqual(["Atlas", "Borealis", "Cygnus"]);
	});

	it("names the link by the title and keeps actions outside it", async () => {
		const onShare = vi.fn();
		render(
			<Item>
				<ItemMedia>M</ItemMedia>
				<ItemContent>
					<ItemTitle><ItemLink href="/atlas">Atlas</ItemLink></ItemTitle>
					<ItemDescription>Updated today</ItemDescription>
				</ItemContent>
				<ItemActions><button type="button" onClick={onShare}>Share</button></ItemActions>
			</Item>,
		);
		const link = screen.getByRole("link", { name: "Atlas" });
		const button = screen.getByRole("button", { name: "Share" });
		expect(link).toHaveAttribute("href", "/atlas");
		expect(link).not.toContainElement(button);
		await userEvent.tab();
		expect(link).toHaveFocus();
		await userEvent.tab();
		expect(button).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(onShare).toHaveBeenCalledOnce();
	});

	it("renders a router link and drops unsafe destinations", () => {
		render(
			<>
				<ItemLink asChild><a href="/routed" data-router="">Routed</a></ItemLink>
				<ItemLink href="javascript:alert(1)">Bad</ItemLink>
			</>,
		);
		expect(screen.getByRole("link", { name: "Routed" })).toHaveAttribute("data-router");
		expect(screen.getByText("Bad")).not.toHaveAttribute("href");
	});

	it("passes refs and class names on every part", () => {
		const refs = {
			group: React.createRef<HTMLUListElement>(),
			item: React.createRef<HTMLDivElement>(),
			media: React.createRef<HTMLDivElement>(),
			content: React.createRef<HTMLDivElement>(),
			title: React.createRef<HTMLDivElement>(),
			link: React.createRef<HTMLAnchorElement>(),
			description: React.createRef<HTMLParagraphElement>(),
			actions: React.createRef<HTMLDivElement>(),
		};
		render(
			<ItemGroup ref={refs.group} className="own">
				<Item ref={refs.item} className="own">
					<ItemMedia ref={refs.media} className="own" />
					<ItemContent ref={refs.content} className="own">
						<ItemTitle ref={refs.title} className="own">
							<ItemLink ref={refs.link} className="own" href="/a">A</ItemLink>
						</ItemTitle>
						<ItemDescription ref={refs.description} className="own" />
					</ItemContent>
					<ItemActions ref={refs.actions} className="own" />
				</Item>
			</ItemGroup>,
		);
		for (const ref of Object.values(refs)) expect(ref.current).toHaveClass("own");
	});
});
