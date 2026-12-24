import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button.js";

describe("Button", () => {
	it("renders its children as accessible button text", () => {
		render(<Button>Save</Button>);
		expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
	});

	it("applies the default variant class when no variant is passed", () => {
		render(<Button>Save</Button>);
		expect(screen.getByRole("button")).toHaveClass("bg-primary");
	});

	it("applies the destructive variant class", () => {
		render(<Button variant="destructive">Delete</Button>);
		expect(screen.getByRole("button")).toHaveClass("bg-destructive");
	});

	it("applies the small size height token", () => {
		render(<Button size="sm">Small</Button>);
		const btn = screen.getByRole("button");
		// sm uses --control-height-sm token (2.25rem fallback).
		expect(btn.className).toMatch(/h-\[var\(--control-height-sm,2\.25rem\)\]/);
	});

	it("disables the button and sets aria-busy when loading", () => {
		render(<Button loading>Saving</Button>);
		const btn = screen.getByRole("button", { name: "Saving" });
		expect(btn).toBeDisabled();
		expect(btn).toHaveAttribute("aria-busy", "true");
	});

	it("fires onClick when activated by keyboard", async () => {
		const onClick = vi.fn();
		render(<Button onClick={onClick}>Go</Button>);
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("does not fire onClick when disabled", async () => {
		const onClick = vi.fn();
		render(
			<Button onClick={onClick} disabled>
				Nope
			</Button>,
		);
		await userEvent.click(screen.getByRole("button"));
		expect(onClick).not.toHaveBeenCalled();
	});

	it("forwards ref to the underlying button element", () => {
		const ref = { current: null } as React.MutableRefObject<HTMLButtonElement | null>;
		render(<Button ref={ref}>Ref</Button>);
		expect(ref.current).toBeInstanceOf(HTMLButtonElement);
	});

	it("renders as child component when asChild is true", () => {
		render(
			<Button asChild>
				<a href="/home">Home</a>
			</Button>,
		);
		expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
	});

	it("keeps its styling and puts the spinner inside a loading child", () => {
		render(
			<Button asChild loading>
				<a href="/go">Go</a>
			</Button>,
		);
		const link = screen.getByRole("link", { name: "Go" });
		expect(link).toHaveClass("bg-primary");
		expect(link).toHaveAttribute("aria-busy", "true");
		expect(link.firstElementChild?.tagName).toBe("svg");
	});

	it("blocks a disabled link, including its own handler", () => {
		const onClick = vi.fn();
		render(
			<Button asChild disabled>
				<a href="#gone" onClick={onClick}>
					Go
				</a>
			</Button>,
		);
		const link = screen.getByRole("link");
		expect(fireEvent.click(link)).toBe(false);
		expect(onClick).not.toHaveBeenCalled();
		expect(link).toHaveAttribute("aria-disabled", "true");
		expect(link).toHaveAttribute("tabindex", "-1");
		expect(link).toHaveClass("opacity-50");
	});

	it("keeps an outline for forced colors", () => {
		render(<Button>Save</Button>);
		expect(screen.getByRole("button")).toHaveClass("focus-visible:outline-hidden");
	});

	it.each([false, null, undefined, ""])("renders nothing for an asChild child of %j", (child) => {
		for (const loading of [false, true]) {
			const { container } = render(
				<Button asChild loading={loading}>
					{child}
				</Button>,
			);
			expect(container).toBeEmptyDOMElement();
		}
	});
});
