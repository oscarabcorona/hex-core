import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog.js";
import { Toaster, toast } from "./sonner.js";

const list = () => document.querySelector<HTMLElement>("[data-sonner-toaster]");

afterEach(() => {
	toast.dismiss();
	document.documentElement.className = "";
	vi.restoreAllMocks();
});

describe("Toaster", () => {
	it("announces a toast and runs its action from the keyboard", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn();
		render(<Toaster />);
		expect(screen.getByRole("region")).toHaveAttribute("aria-live", "polite");
		act(() => {
			toast("Archived", { description: "Moved to All mail", action: { label: "Undo", onClick } });
		});
		expect(await screen.findByText("Archived")).toBeInTheDocument();
		expect(screen.getByText("Moved to All mail")).toBeInTheDocument();
		// Sonner's shortcut moves focus to the list.
		await user.keyboard("{Alt>}[KeyT]{/Alt}");
		expect(list()).toHaveFocus();
		screen.getByRole("button", { name: "Undo" }).focus();
		await user.keyboard("{Enter}");
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("uses the theme tokens, keeping the caller's style", async () => {
		render(<Toaster style={{ zIndex: 5 }} />);
		act(() => {
			toast("Saved");
		});
		await screen.findByText("Saved");
		expect(list()?.style.getPropertyValue("--normal-bg")).toBe("hsl(var(--background))");
		expect(list()?.style.getPropertyValue("--normal-text")).toBe("hsl(var(--foreground))");
		expect(list()?.style.getPropertyValue("--normal-border")).toBe("hsl(var(--border))");
		expect(list()?.style.zIndex).toBe("5");
	});

	it("follows the dark class, not the system, unless a theme is given", async () => {
		const { rerender } = render(<Toaster />);
		act(() => {
			toast("Saved");
		});
		await screen.findByText("Saved");
		expect(list()).toHaveAttribute("data-sonner-theme", "light");
		act(() => document.documentElement.classList.add("dark"));
		await waitFor(() => expect(list()).toHaveAttribute("data-sonner-theme", "dark"));
		rerender(<Toaster theme="light" />);
		await waitFor(() => expect(list()).toHaveAttribute("data-sonner-theme", "light"));
	});

	it("leaves no color scheme listener behind", () => {
		const matchMedia = vi.spyOn(window, "matchMedia");
		render(<Toaster />).unmount();
		expect(matchMedia).not.toHaveBeenCalled();
	});

	it("can be clicked over an open dialog, which stays open", async () => {
		const user = userEvent.setup({ pointerEventsCheck: 0 });
		const onClick = vi.fn();
		const onOpenChange = vi.fn();
		render(
			<>
				<Toaster />
				<Dialog defaultOpen onOpenChange={onOpenChange}>
					<DialogContent aria-describedby={undefined}>
						<DialogTitle>Edit</DialogTitle>
					</DialogContent>
				</Dialog>
			</>,
		);
		// Radix starts listening for presses outside one task after it opens.
		await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
		act(() => {
			toast("Could not save", { action: { label: "Retry", onClick } });
		});
		// Radix puts `pointer-events: none` on the body, which toasts would inherit.
		expect((await screen.findByRole("region")).parentElement).toHaveClass("pointer-events-auto");
		await user.click(screen.getByText("Retry"));
		expect(onClick).toHaveBeenCalledOnce();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it("hides its presses from listeners on React's own root, which is the document in a Next app", async () => {
		const container = document.body.appendChild(document.createElement("div"));
		const onPress = vi.fn();
		render(<Toaster />, { container });
		container.addEventListener("pointerdown", onPress);
		act(() => {
			toast("Saved");
		});
		fireEvent.pointerDown(await screen.findByText("Saved"));
		expect(onPress).not.toHaveBeenCalled();
		container.remove();
	});
});
