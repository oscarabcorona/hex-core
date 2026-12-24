// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as React from "react";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../../components/dialog/dialog.js";
import { SearchField } from "./search-field.js";

/**
 * Press a key the way Safari does when it confirms or cancels an IME candidate:
 * the composition has ended already and only the key code gives it away.
 */
const pressImeKey = (target: HTMLElement, key: string) => {
	fireEvent.compositionEnd(target);
	fireEvent.keyDown(target, { key, keyCode: 229 });
};

describe("SearchField", () => {
	it("is a named searchbox without a clear button while empty", () => {
		render(<SearchField aria-label="Search orders" />);
		expect(screen.getByRole("searchbox", { name: "Search orders" })).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("clears with the button and puts focus back in the input", async () => {
		const onValueChange = vi.fn();
		render(<SearchField aria-label="Search" onValueChange={onValueChange} />);
		const input = screen.getByRole("searchbox");
		await userEvent.type(input, "ab");
		expect(onValueChange).toHaveBeenLastCalledWith("ab");
		await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
		expect(input).toHaveValue("");
		expect(input).toHaveFocus();
		expect(onValueChange).toHaveBeenLastCalledWith("");
	});

	it("clears on Escape, and lets a second Escape reach the parent", async () => {
		const onParentKeyDown = vi.fn();
		render(
			<div onKeyDown={(event) => event.key === "Escape" && onParentKeyDown()}>
				<SearchField aria-label="Search" defaultValue="boots" />
			</div>,
		);
		const input = screen.getByRole("searchbox");
		await userEvent.click(input);
		await userEvent.keyboard("{Escape}");
		expect(input).toHaveValue("");
		expect(onParentKeyDown).not.toHaveBeenCalled();
		await userEvent.keyboard("{Escape}");
		expect(onParentKeyDown).toHaveBeenCalledOnce();
	});

	it("runs onSearch with the text on Enter", async () => {
		const onSearch = vi.fn();
		render(<SearchField aria-label="Search" onSearch={onSearch} />);
		await userEvent.type(screen.getByRole("searchbox"), "boots{Enter}");
		expect(onSearch).toHaveBeenCalledExactlyOnceWith("boots");
	});

	it("only changes a controlled value through its owner", async () => {
		const onValueChange = vi.fn();
		render(<SearchField aria-label="Search" value="boots" onValueChange={onValueChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
		expect(onValueChange).toHaveBeenCalledWith("");
		expect(screen.getByRole("searchbox")).toHaveValue("boots");
	});

	it("cannot be cleared while disabled or read-only", async () => {
		const { rerender } = render(<SearchField aria-label="Search" defaultValue="boots" disabled />);
		expect(screen.getByRole("searchbox")).toBeDisabled();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		rerender(<SearchField aria-label="Search" defaultValue="boots" readOnly />);
		await userEvent.click(screen.getByRole("searchbox"));
		await userEvent.keyboard("{Escape}");
		expect(screen.getByRole("searchbox")).toHaveValue("boots");
	});

	it("submits under its name and forwards ref and className", () => {
		const ref = createRef<HTMLInputElement>();
		render(
			<form data-testid="form">
				<SearchField ref={ref} aria-label="Search" name="q" defaultValue="boots" className="w-60" />
			</form>,
		);
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect(new FormData(form).get("q")).toBe("boots");
		expect(ref.current).toBe(screen.getByRole("searchbox"));
		expect(form.firstElementChild).toHaveClass("w-60");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<SearchField
					form="reset-form"
					aria-label="Search"
					name="q"
					defaultValue="boots"
					onValueChange={onValueChange}
				/>
			</>,
		);
		await userEvent.type(screen.getByRole("searchbox"), "x");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("searchbox")).toHaveValue("boots");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["q", "boots"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("keeps its text when the form cancels the reset, or the value is controlled", async () => {
		render(
			<form onReset={(event) => event.preventDefault()}>
				<SearchField aria-label="Search" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(screen.getByRole("searchbox"), "boots");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("searchbox")).toHaveValue("boots");
		cleanup();
		render(
			<form>
				<SearchField aria-label="Search" value="hats" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(screen.getByRole("searchbox")).toHaveValue("hats");
	});
});

describe("inside a dialog", () => {
	const inDialog = (onOpenChange: (open: boolean) => void, field: React.ReactNode) =>
		render(
			<Dialog open onOpenChange={onOpenChange}>
				<DialogContent aria-describedby={undefined}>
					<DialogTitle>Find</DialogTitle>
					{field}
				</DialogContent>
			</Dialog>,
		);

	it("clears on the first Escape and closes the dialog on the second", async () => {
		const onOpenChange = vi.fn();
		inDialog(onOpenChange, <SearchField aria-label="Search" defaultValue="boots" />);
		await userEvent.click(screen.getByRole("searchbox"));
		await userEvent.keyboard("{Escape}");
		expect(screen.getByRole("searchbox")).toHaveValue("");
		expect(onOpenChange).not.toHaveBeenCalled();
		await userEvent.keyboard("{Escape}");
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	});

	it("keeps the text when the consumer handles Escape", async () => {
		inDialog(
			vi.fn(),
			<SearchField
				aria-label="Search"
				defaultValue="boots"
				onKeyDown={(event) => event.preventDefault()}
			/>,
		);
		await userEvent.click(screen.getByRole("searchbox"));
		await userEvent.keyboard("{Escape}");
		expect(screen.getByRole("searchbox")).toHaveValue("boots");
	});

	it("leaves the key that ends an IME composition alone in Safari", async () => {
		const onSearch = vi.fn();
		render(<SearchField aria-label="Search" defaultValue="にほん" onSearch={onSearch} />);
		const input = screen.getByRole("searchbox");
		pressImeKey(input, "Enter");
		expect(onSearch).not.toHaveBeenCalled();
		pressImeKey(input, "Escape");
		expect(input).toHaveValue("にほん");
	});

	it("reports a clear through onChange too, once each", async () => {
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		/**
		 * Owns the text through the native change event only.
		 * @returns The test component.
		 */
		function Owner() {
			const [query, setQuery] = useState("boots");
			return (
				<SearchField
					aria-label="Search"
					value={query}
					onValueChange={onValueChange}
					onChange={(event) => {
						onChange(event.currentTarget.value);
						setQuery(event.currentTarget.value);
					}}
				/>
			);
		}
		render(<Owner />);
		const input = screen.getByRole("searchbox");
		await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
		expect(input).toHaveValue("");
		expect(onChange).toHaveBeenCalledExactlyOnceWith("");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("");
		await userEvent.type(input, "a{Escape}");
		expect(input).toHaveValue("");
		expect(onChange).toHaveBeenLastCalledWith("");
	});
});
