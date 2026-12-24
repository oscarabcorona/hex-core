import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "./select.js";

/*
 * Radix Select renders its content inside a portal triggered by pointer events
 * that the test DOM doesn't fully implement (jsdom lacks hasPointerCapture; neither
 * DOM does getBoundingClientRect geometry). These tests cover the trigger surface only — the parts that mount
 * synchronously without opening the popover.
 */

function renderSelect(
	props: Partial<React.ComponentProps<typeof Select>> = {},
): void {
	render(
		<Select {...props}>
			<SelectTrigger aria-label="Plan">
				<SelectValue placeholder="Pick a plan" />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value="free">Free</SelectItem>
				<SelectItem value="pro">Pro</SelectItem>
			</SelectContent>
		</Select>,
	);
}

describe("Select", () => {
	it("renders an accessible combobox trigger with the placeholder", () => {
		renderSelect();
		const trigger = screen.getByRole("combobox", { name: "Plan" });
		expect(trigger).toBeInTheDocument();
		expect(trigger).toHaveTextContent("Pick a plan");
	});

	it("shows the defaultValue label inside the trigger", () => {
		renderSelect({ defaultValue: "pro" });
		expect(screen.getByRole("combobox", { name: "Plan" })).toHaveTextContent("Pro");
	});

	it("disables the trigger when disabled", () => {
		render(
			<Select disabled>
				<SelectTrigger aria-label="t">
					<SelectValue placeholder="x" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="a">A</SelectItem>
				</SelectContent>
			</Select>,
		);
		expect(screen.getByRole("combobox")).toBeDisabled();
	});

	it("merges consumer className on the trigger", () => {
		render(
			<Select>
				<SelectTrigger aria-label="t" className="custom-class">
					<SelectValue placeholder="x" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="a">A</SelectItem>
				</SelectContent>
			</Select>,
		);
		const trigger = screen.getByRole("combobox");
		expect(trigger).toHaveClass("custom-class");
		expect(trigger).toHaveClass("rounded-md");
	});

	it("forwards SelectTrigger ref to its button element", () => {
		const ref = { current: null } as React.MutableRefObject<HTMLButtonElement | null>;
		render(
			<Select>
				<SelectTrigger aria-label="t" ref={ref}>
					<SelectValue placeholder="x" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="a">A</SelectItem>
				</SelectContent>
			</Select>,
		);
		expect(ref.current).toBeInstanceOf(HTMLButtonElement);
	});
});

describe("Select list", () => {
	it("fits the screen and shows the active option in forced colors", () => {
		render(
			<Select open>
				<SelectTrigger aria-label="Plan">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="free">Free</SelectItem>
				</SelectContent>
			</Select>,
		);
		const list = screen.getByRole("listbox");
		expect(list).toHaveClass(
			"max-h-[min(24rem,var(--radix-select-content-available-height))]",
		);
		expect(list).not.toHaveClass("max-h-96");
		expect(screen.getByRole("option")).toHaveClass("forced-colors:focus:bg-[Highlight]");
	});

	it("reports an empty string, never undefined, on a form reset", async () => {
		const onValueChange = vi.fn();
		render(
			<form data-testid="form">
				<Select name="plan" onValueChange={onValueChange}>
					<SelectTrigger aria-label="Plan">
						<SelectValue placeholder="Pick a plan" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="free">Free</SelectItem>
					</SelectContent>
				</Select>
			</form>,
		);
		act(() => screen.getByRole("combobox").focus());
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("free");
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(screen.getByRole("combobox")).toHaveTextContent("Pick a plan");
	});
});
