import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarItem,
	SidebarProvider,
	SidebarTrigger,
} from "./sidebar.js";

const trigger = <SidebarTrigger />;
/**
 * A small app shell.
 * @returns The provider with a sidebar and a main area.
 */
function Shell({
	children = trigger,
	side,
	sidebarRef,
	...props
}: Partial<React.ComponentProps<typeof SidebarProvider>> &
	Pick<React.ComponentProps<typeof Sidebar>, "side"> & { sidebarRef?: React.Ref<HTMLElement> }) {
	return (
		<SidebarProvider {...props}>
			<Sidebar side={side} ref={sidebarRef} data-testid="sidebar">
				<SidebarHeader>Acme</SidebarHeader>
				<SidebarContent>
					<SidebarItem active>Dashboard</SidebarItem>
					<SidebarItem asChild>
						<a href="/projects">Projects</a>
					</SidebarItem>
				</SidebarContent>
				<SidebarFooter>Jane</SidebarFooter>
			</Sidebar>
			<main>{children}</main>
		</SidebarProvider>
	);
}
const sidebar = () => screen.getByTestId("sidebar");

describe("Sidebar", () => {
	it("renders its parts and marks the current item", () => {
		render(<Shell />);
		expect(screen.getByRole("complementary")).toHaveTextContent("AcmeDashboardProjectsJane");
		expect(screen.getByRole("button", { name: "Dashboard" })).toHaveAttribute(
			"aria-current",
			"page",
		);
		expect(screen.getByRole("link", { name: "Projects" })).not.toHaveAttribute("aria-current");
	});

	it("toggles from the keyboard and renames the trigger", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(<Shell onOpenChange={onOpenChange} />);
		screen.getByRole("button", { name: "Collapse sidebar" }).focus();
		await user.keyboard("{Enter}");
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(sidebar()).toHaveAttribute("data-state", "closed");
		const expand = screen.getByRole("button", { name: "Expand sidebar" });
		expect(expand).toHaveAttribute("aria-expanded", "false");
		await user.keyboard(" ");
		expect(sidebar()).toHaveAttribute("data-state", "open");
	});

	it("takes a closed sidebar out of reach and brings it back", async () => {
		const user = userEvent.setup();
		const ref = React.createRef<HTMLElement>();
		render(<Shell defaultOpen={false} sidebarRef={ref} />);
		expect(ref.current).toBe(sidebar());
		expect(sidebar().inert).toBe(true);
		expect(sidebar()).toHaveAttribute("aria-hidden", "true");
		await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
		expect(sidebar().inert).toBe(false);
		expect(sidebar()).not.toHaveAttribute("aria-hidden");
		expect(sidebar()).not.toHaveClass("invisible");
	});

	// `inert` as a prop is dropped by React 18, so the class has to be enough.
	it("hides a closed sidebar in the server HTML", () => {
		const html = renderToString(<Shell defaultOpen={false} />);
		expect(html).toMatch(/<aside[^>]*class="[^"]*\binvisible\b/);
		expect(html).not.toMatch(/<aside[^>]*inert/);
	});

	it("follows a controlled open state", async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(<Shell open onOpenChange={onOpenChange} />);
		await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
		expect(sidebar()).toHaveAttribute("data-state", "open");
	});

	it("puts the border next to the content, and none when closed", () => {
		const { rerender } = render(<Shell open />);
		expect(sidebar()).toHaveClass("border-e");
		rerender(<Shell open side="right" />);
		expect(sidebar()).toHaveClass("border-s", "border-e-0");
		rerender(<Shell open={false} side="right" />);
		expect(sidebar()).toHaveClass("border-s-0", "border-e-0");
		expect(sidebar()).not.toHaveClass("border-s");
	});
});

describe("SidebarTrigger", () => {
	it("renders and toggles its child with asChild", async () => {
		const user = userEvent.setup();
		render(
			<Shell>
				<SidebarTrigger asChild>
					<button type="button" className="mine">
						Menu
					</button>
				</SidebarTrigger>
			</Shell>,
		);
		const menu = screen.getByRole("button", { name: "Menu" });
		expect(menu).toHaveAttribute("aria-expanded", "true");
		expect(menu).toHaveAttribute("class", "mine");
		await user.click(menu);
		expect(menu).toHaveAttribute("aria-expanded", "false");
	});

	it("keeps its size beside text and respects preventDefault", async () => {
		const user = userEvent.setup();
		render(
			<Shell>
				<SidebarTrigger onClick={(event) => event.preventDefault()} />
			</Shell>,
		);
		const button = screen.getByRole("button", { name: "Collapse sidebar" });
		expect(button).toHaveClass("shrink-0");
		await user.click(button);
		expect(sidebar()).toHaveAttribute("data-state", "open");
	});
});
