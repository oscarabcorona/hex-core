import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell.js";

describe("AppShell", () => {
	it("renders sidebar, header, and main content", () => {
		render(
			<AppShell sidebar={<nav>Nav</nav>} header={<span>Topbar</span>}>
				<p>Body content</p>
			</AppShell>,
		);
		expect(screen.getByText("Nav")).toBeInTheDocument();
		expect(screen.getByText("Topbar")).toBeInTheDocument();
		expect(screen.getByText("Body content")).toBeInTheDocument();
	});

	it("opens the mobile drawer from the menu button", async () => {
		const user = userEvent.setup();
		render(
			<AppShell sidebar={<nav>Nav</nav>}>
				<p>Body</p>
			</AppShell>,
		);
		const openButton = screen.getByRole("button", { name: "Open menu" });
		expect(openButton).toHaveAttribute("aria-expanded", "false");
		await user.click(openButton);
		// Drawer adds a dismiss button; the sidebar nav now appears twice (drawer + desktop).
		expect(screen.getByRole("button", { name: "Close menu" })).toBeInTheDocument();
		expect(screen.getAllByText("Nav")).toHaveLength(2);
	});

	it("has no collapse button unless collapsible", () => {
		render(<AppShell sidebar={<nav>Nav</nav>}>Body</AppShell>);
		expect(screen.queryByRole("button", { name: "Collapse sidebar" })).toBeNull();
	});

	it("translates the names of its buttons", async () => {
		const user = userEvent.setup();
		render(
			<AppShell sidebar={<nav>Nav</nav>} collapsible labels={{ collapse: "Contraer", expand: "Expandir" }}>
				Body
			</AppShell>,
		);
		await user.click(screen.getByRole("button", { name: "Contraer" }));
		expect(screen.getByRole("button", { name: "Expandir" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
	});

	it("collapses the sidebar to a rail and reports it", async () => {
		const user = userEvent.setup();
		const onCollapsedChange = vi.fn();
		const { container } = render(
			<AppShell sidebar={<nav>Nav</nav>} collapsible onCollapsedChange={onCollapsedChange}>
				Body
			</AppShell>,
		);
		await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
		expect(onCollapsedChange).toHaveBeenCalledWith(true);
		expect(container.firstElementChild).toHaveAttribute("data-sidebar", "collapsed");
		expect(screen.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute("aria-expanded", "false");
	});
});
