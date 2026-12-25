import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs.js";

const NAMES = ["Account", "Password", "Team"];
/**
 * Render three tabs, the last one disabled.
 * @returns The Testing Library result.
 */
const renderTabs = (props: React.ComponentProps<typeof Tabs> = {}) =>
	render(
		<Tabs defaultValue="Account" {...props}>
			<TabsList aria-label="Settings">
				{NAMES.map((name) => (
					<TabsTrigger key={name} value={name} disabled={name === "Team"}>
						{name}
					</TabsTrigger>
				))}
			</TabsList>
			{NAMES.map((name) => (
				<TabsContent key={name} value={name}>
					{name} panel
				</TabsContent>
			))}
		</Tabs>,
	);
const tab = (name: string) => screen.getByRole("tab", { name });

describe("Tabs", () => {
	it("shows the panel of the selected tab", async () => {
		const user = userEvent.setup();
		const onValueChange = vi.fn();
		renderTabs({ onValueChange });
		expect(screen.getByRole("tabpanel", { name: "Account" })).toHaveTextContent("Account panel");
		await user.click(tab("Password"));
		expect(tab("Password")).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("tabpanel", { name: "Password" })).toHaveTextContent("Password panel");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("Password");
	});

	it("moves with Left and Right, skips disabled tabs, and wraps", async () => {
		const user = userEvent.setup();
		renderTabs();
		await user.tab();
		expect(tab("Account")).toHaveFocus();
		await user.keyboard("{ArrowRight}");
		expect(tab("Password")).toHaveFocus();
		expect(tab("Password")).toHaveAttribute("aria-selected", "true");
		await user.keyboard("{ArrowRight}");
		expect(tab("Account")).toHaveFocus();
	});

	it("stacks and moves with Up and Down when vertical", async () => {
		const user = userEvent.setup();
		renderTabs({ orientation: "vertical" });
		const list = screen.getByRole("tablist");
		expect(list).toHaveAttribute("data-orientation", "vertical");
		expect(list).toHaveClass("data-[orientation=vertical]:flex-col");
		await user.tab();
		await user.keyboard("{ArrowDown}");
		expect(tab("Password")).toHaveFocus();
	});

	it("scrolls instead of widening the page, and lets className set the alignment", () => {
		const list = (className?: string) => (
			<Tabs>
				<TabsList className={className} />
			</Tabs>
		);
		const { rerender } = render(list());
		expect(screen.getByRole("tablist")).toHaveClass(
			"max-w-full",
			"overflow-x-auto",
			"[:where(&)]:[justify-content:safe_center]",
		);
		// Only in Tailwind 4, so it would leave the tabs uncentered in Tailwind 3.
		expect(screen.getByRole("tablist")).not.toHaveClass("justify-center-safe");
		rerender(list("justify-start"));
		// The centering has no specificity, so any justify class beats it.
		expect(screen.getByRole("tablist")).toHaveClass("justify-start");
	});

	it("keeps the tabs inside the list's height, which would clip them, in a row or a grid", () => {
		renderTabs();
		expect(screen.getByRole("tablist")).toHaveClass("auto-rows-fr");
		expect(tab("Account")).toHaveClass("max-h-full");
	});
});
