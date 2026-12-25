import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuTrigger,
} from "./navigation-menu.js";

/** Render a bar with one panel and one plain link. */
function setup() {
	render(
		<NavigationMenu className="extra">
			<NavigationMenuList>
				<NavigationMenuItem>
					<NavigationMenuTrigger>Products</NavigationMenuTrigger>
					<NavigationMenuContent>
						<NavigationMenuLink href="#docs">Docs</NavigationMenuLink>
					</NavigationMenuContent>
				</NavigationMenuItem>
				<NavigationMenuItem>
					<NavigationMenuLink href="#about">About</NavigationMenuLink>
				</NavigationMenuItem>
			</NavigationMenuList>
		</NavigationMenu>,
	);
}

const trigger = () => screen.getByRole("button", { name: "Products" });

describe("NavigationMenu", () => {
	it("is a navigation landmark with a closed panel", () => {
		setup();
		expect(screen.getByRole("navigation")).toHaveClass("extra");
		expect(trigger()).toHaveAttribute("aria-expanded", "false");
		expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "#about");
		expect(screen.queryByRole("link", { name: "Docs" })).not.toBeInTheDocument();
	});

	it("opens from the keyboard and closes on Escape", async () => {
		const user = userEvent.setup();
		setup();
		await user.tab();
		expect(trigger()).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(trigger()).toHaveAttribute("aria-expanded", "true");
		expect(await screen.findByRole("link", { name: "Docs" })).toBeInTheDocument();
		await user.keyboard("{Escape}");
		await waitFor(() => expect(trigger()).toHaveAttribute("aria-expanded", "false"));
		expect(trigger()).toHaveFocus();
	});

	it("keeps the panel within the screen, and a focus outline for forced colors", async () => {
		setup();
		await userEvent.click(trigger());
		const link = await screen.findByRole("link", { name: "Docs" });
		expect(link.closest("[class*='max-w-[calc(100vw-2rem)]']")).not.toBeNull();
		expect(trigger()).toHaveClass("focus:outline-hidden");
	});
});
