import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CommerceStoreNav } from "./commerce-store-nav.js";

const CATEGORIES = [
	{ label: "New", href: "/c/new" },
	{ label: "Bags", href: "/c/bags" },
];

describe("CommerceStoreNav", () => {
	it("renders logo + categories + actions", () => {
		render(
			<CommerceStoreNav
				logo={<span>Shop</span>}
				categories={CATEGORIES}
				actions={<a href="/cart">Cart (2)</a>}
			/>,
		);
		expect(screen.getByText("Shop")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "New" })).toHaveAttribute("href", "/c/new");
		expect(screen.getByRole("link", { name: "Cart (2)" })).toBeInTheDocument();
	});

	it("toggles the mobile menu with the correct aria-expanded + label", async () => {
		const user = userEvent.setup();
		render(<CommerceStoreNav logo={<span>Shop</span>} categories={CATEGORIES} />);
		const toggle = screen.getByRole("button", { name: "Open menu" });
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		await user.click(toggle);
		expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
	});

	it("closes the mobile menu after a link is chosen", async () => {
		const user = userEvent.setup();
		render(<CommerceStoreNav logo={<span>Logo</span>} categories={CATEGORIES} />);
		const toggle = screen.getByRole("button", { name: "Open menu" });
		await user.click(toggle);
		await user.click(screen.getAllByRole("link", { name: "Bags" })[1]);
		expect(toggle).toHaveAttribute("aria-expanded", "false");
	});

	it("closes the mobile menu on Escape and returns focus to its button", async () => {
		const user = userEvent.setup();
		render(<CommerceStoreNav logo={<span>Logo</span>} categories={CATEGORIES} />);
		const toggle = screen.getByRole("button", { name: "Open menu" });
		await user.click(toggle);
		await user.tab();
		await user.keyboard("{Escape}");
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		expect(toggle).toHaveFocus();
	});

	it("points each toggle at its own panel when used twice", async () => {
		const user = userEvent.setup();
		render(
			<>
				<CommerceStoreNav logo="a" categories={CATEGORIES} />
				<CommerceStoreNav logo="b" categories={CATEGORIES} />
			</>,
		);
		const toggles = screen.getAllByRole("button", { name: "Open menu" });
		for (const toggle of toggles) await user.click(toggle);
		const panels = toggles.map((toggle) => toggle.getAttribute("aria-controls") ?? "");
		expect(new Set(panels).size).toBe(2);
		for (const id of panels) expect(document.getElementById(id)).toBeInTheDocument();
	});
});
