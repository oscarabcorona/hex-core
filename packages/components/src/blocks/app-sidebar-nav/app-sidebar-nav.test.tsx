import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppSidebarNav } from "./app-sidebar-nav.js";

const GROUPS = [
	{ items: [{ label: "Dashboard", href: "/app", active: true }, { label: "Reports", href: "/app/reports" }] },
	{ title: "Settings", items: [{ label: "Billing", href: "/app/billing" }] },
];

describe("AppSidebarNav", () => {
	it("renders brand, group titles, links, and footer", () => {
		render(
			<AppSidebarNav
				brand={<span>Acme</span>}
				groups={GROUPS}
				footer={<a href="/logout">Sign out</a>}
			/>,
		);
		expect(screen.getByText("Acme")).toBeInTheDocument();
		expect(screen.getByText("Settings")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute("href", "/app/reports");
		expect(screen.getByRole("link", { name: "Sign out" })).toBeInTheDocument();
	});

	it("marks the active item with aria-current=page", () => {
		render(<AppSidebarNav groups={GROUPS} />);
		expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Reports" })).not.toHaveAttribute("aria-current");
	});

	it("opens a submenu that holds the active page", () => {
		const { container } = render(
			<AppSidebarNav
				groups={[
					{
						items: [
							{
								label: "Settings",
								href: "/settings",
								items: [
									{ label: "General", href: "/settings/general" },
									{ label: "Members", href: "/settings/members", active: true },
								],
							},
							{ label: "Help", href: "/help", items: [{ label: "Guides", href: "/help/guides" }] },
						],
					},
				]}
			/>,
		);
		const [settings, help] = container.querySelectorAll("details");
		expect(settings.open).toBe(true);
		expect(help.open).toBe(false);
		expect(screen.getByRole("link", { name: "Members" })).toHaveAttribute("aria-current", "page");
	});

	it("marks an active submenu parent as the current page", () => {
		const { container } = render(
			<AppSidebarNav
				groups={[
					{
						items: [
							{ label: "Settings", href: "/s", active: true, items: [{ label: "General", href: "/s/g" }] },
							{ label: "Help", href: "/help", items: [{ label: "Guides", href: "/help/guides" }] },
						],
					},
				]}
			/>,
		);
		expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
		expect(screen.getByRole("link", { name: "Help" })).not.toHaveAttribute("aria-current");
		expect(container.querySelector("details")?.open).toBe(true);
	});

	it("keeps the page of a submenu parent reachable, and says a page under it is open", () => {
		render(
			<AppSidebarNav
				groups={[{ items: [{ label: "Settings", href: "/s", items: [{ label: "Members", href: "/s/m", active: true }] }] }]}
			/>,
		);
		const parent = screen.getByRole("link", { name: "Settings" });
		expect(parent).toHaveAttribute("href", "/s");
		expect(parent).toHaveAttribute("aria-current", "true");
	});
});
