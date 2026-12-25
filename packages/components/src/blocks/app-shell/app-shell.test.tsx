import { act, render, screen, within } from "@testing-library/react";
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
		// The drawer has a close button; the sidebar nav now appears twice (drawer + desktop).
		expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
		expect(screen.getAllByText("Nav")).toHaveLength(2);
	});

	it("opens the drawer as a modal, and Escape closes it and returns focus", async () => {
		const user = userEvent.setup();
		render(<AppShell sidebar={<a href="#reports">Reports</a>}>Body</AppShell>);
		const menuButton = screen.getByRole("button", { name: "Open menu" });
		await user.click(menuButton);

		const drawer = screen.getByRole("dialog", { name: "Menu" });
		expect(drawer.contains(document.activeElement)).toBe(true);
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(menuButton).toHaveFocus();
	});

	it("closes the drawer from its close button and after a link is chosen", async () => {
		const user = userEvent.setup();
		render(<AppShell sidebar={<a href="#reports">Reports</a>}>Body</AppShell>);

		await user.click(screen.getByRole("button", { name: "Open menu" }));
		// The close button sits outside the panel, which must not clip it.
		expect(screen.getByRole("dialog")).toHaveClass("overflow-visible");
		await user.click(screen.getByRole("button", { name: "Close" }));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Open menu" }));
		await user.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Reports" }));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("closes the drawer when the window grows to where the fixed sidebar shows", async () => {
		const user = userEvent.setup();
		const wide = Object.assign(new EventTarget(), { matches: false });
		const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
			media,
			get matches() {
				return wide.matches;
			},
			onchange: null,
			addEventListener: wide.addEventListener.bind(wide),
			removeEventListener: wide.removeEventListener.bind(wide),
			dispatchEvent: wide.dispatchEvent.bind(wide),
			addListener: vi.fn(),
			removeListener: vi.fn(),
		}));
		render(<AppShell sidebar={<a href="#reports">Reports</a>}>Body</AppShell>);
		await user.click(screen.getByRole("button", { name: "Open menu" }));

		wide.matches = true;
		act(() => void wide.dispatchEvent(new Event("change")));

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		matchMedia.mockRestore();
	});
});
