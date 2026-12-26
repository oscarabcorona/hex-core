import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomNav, BottomNavAction, BottomNavItem } from "./bottom-nav.js";

const icon = <svg />;
const height = () => document.documentElement.style.getPropertyValue("--bottom-nav-height");

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("BottomNav", () => {
	it("is a named landmark with a list, and marks the current place", () => {
		render(
			<BottomNav aria-label="Places">
				<BottomNavItem href="/" icon={icon} label="Home" current />
				<BottomNavItem href="/inbox" icon={icon} label="Inbox" />
				<BottomNavItem icon={icon} label="More" current />
			</BottomNav>,
		);
		const nav = screen.getByRole("navigation", { name: "Places" });
		expect(within(nav).getAllByRole("listitem")).toHaveLength(3);
		expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Inbox" })).not.toHaveAttribute("aria-current");
		expect(screen.getByRole("button", { name: "More" })).toHaveAttribute("aria-current", "true");
	});

	it("reads the badge after the label, and drops it at zero", () => {
		const { rerender } = render(
			<BottomNavItem href="/" icon={icon} label="Inbox" badge={{ count: 120, label: "120 unread" }} />,
		);
		expect(screen.getByRole("link")).toHaveAccessibleName("Inbox 120 unread");
		expect(screen.getByText("99+")).toBeInTheDocument();
		rerender(<BottomNavItem href="/" icon={icon} label="Inbox" badge={{ count: 0, label: "0 unread" }} />);
		expect(screen.getByRole("link")).toHaveAccessibleName("Inbox");
		rerender(<BottomNavItem href="/" icon={icon} label="Inbox" badge={{ label: "New" }} />);
		expect(screen.getByRole("link")).toHaveAccessibleName("Inbox New");
	});

	it("fills a router's link, which can set the current place itself", () => {
		render(
			<BottomNavItem asChild icon={icon} label="Home">
				<a href="/home" aria-current="page" data-router="" />
			</BottomNavItem>,
		);
		const link = screen.getByRole("link", { name: "Home" });
		expect(link).toHaveAttribute("data-router");
		expect(link).toHaveAttribute("aria-current", "page");
	});

	it("runs the main button by pointer and keyboard", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn();
		const ref = React.createRef<HTMLElement>();
		render(<BottomNavAction ref={ref} icon={icon} label="Create" onClick={onClick} />);
		const button = screen.getByRole("button", { name: "Create" });
		expect(ref.current).toBe(button);
		await user.click(button);
		await user.keyboard("{Enter}");
		expect(onClick).toHaveBeenCalledTimes(2);
	});

	it("hides from the chosen width", () => {
		const { rerender } = render(<BottomNav>{null}</BottomNav>);
		expect(screen.getByRole("navigation", { name: "Main" })).toHaveClass("md:hidden", "fixed");
		rerender(<BottomNav hideFrom="lg">{null}</BottomNav>);
		expect(screen.getByRole("navigation")).toHaveClass("lg:hidden");
		expect(screen.getByRole("navigation")).not.toHaveClass("md:hidden");
	});

	it("tells the page its height while it is fixed", () => {
		let resize = () => {};
		vi.stubGlobal(
			"ResizeObserver",
			class {
				constructor(callback: () => void) {
					resize = callback;
				}
				observe = () => {};
				disconnect = () => {};
			},
		);
		const size = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(90);
		const { rerender, unmount } = render(<BottomNav>{null}</BottomNav>);
		expect(height()).toBe("90px");
		size.mockReturnValue(0);
		act(() => resize());
		expect(height()).toBe("0px");
		rerender(<BottomNav position="static">{null}</BottomNav>);
		expect(height()).toBe("");
		rerender(<BottomNav>{null}</BottomNav>);
		expect(height()).toBe("0px");
		unmount();
		expect(height()).toBe("");
	});
});
