// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog.js";
import { Editable } from "./editable.js";

const preview = () => screen.getByRole("button");
const input = () => screen.getByRole("textbox", { name: "Project name" });

/**
 * Press a key the way Safari does when it confirms or cancels an IME candidate:
 * the composition has ended already and only the key code gives it away.
 */
const pressImeKey = (target: HTMLElement, key: string) => {
	fireEvent.compositionEnd(target);
	fireEvent.keyDown(target, { key, keyCode: 229 });
};

describe("Editable", () => {
	it("shows the text as a button that says it can be edited", () => {
		render(<Editable label="Project name" defaultValue="Atlas" />);
		expect(preview()).toHaveAccessibleName("Atlas Edit project name");
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});

	it("saves on Enter and returns focus to the preview", async () => {
		const onValueChange = vi.fn();
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<Editable label="Project name" defaultValue="Atlas" onValueChange={onValueChange} />
			</form>,
		);
		await userEvent.click(preview());
		expect(input()).toHaveFocus();
		// The text starts selected, so typing replaces it.
		await userEvent.keyboard("Borealis{Enter}");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("Borealis");
		expect(preview()).toHaveTextContent("Borealis");
		expect(preview()).toHaveFocus();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("opens from the keyboard", async () => {
		render(<Editable label="Project name" defaultValue="Atlas" />);
		await userEvent.tab();
		await userEvent.keyboard("{Enter}");
		expect(input()).toHaveFocus();
	});

	it("restores the text on Escape", async () => {
		const onValueChange = vi.fn();
		render(<Editable label="Project name" defaultValue="Atlas" onValueChange={onValueChange} />);
		await userEvent.click(preview());
		await userEvent.keyboard("Nope{Escape}");
		expect(preview()).toHaveTextContent("Atlas");
		expect(preview()).toHaveFocus();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("does not report a commit that changed nothing", async () => {
		const onValueChange = vi.fn();
		render(<Editable label="Project name" defaultValue="Atlas" onValueChange={onValueChange} />);
		await userEvent.click(preview());
		await userEvent.keyboard("{Enter}");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it.each([
		["commit", "Nova"],
		["cancel", "Atlas"],
	] as const)("with blurBehavior %s, leaving the input ends on %s", async (behavior, expected) => {
		render(
			<>
				<Editable label="Project name" defaultValue="Atlas" blurBehavior={behavior} />
				<a href="#next">Next</a>
			</>,
		);
		await userEvent.click(preview());
		await userEvent.keyboard("Nova");
		await userEvent.click(screen.getByRole("link"));
		expect(preview()).toHaveTextContent(expected);
		expect(preview()).not.toHaveFocus();
	});

	it("with blurBehavior none, stays in editing", async () => {
		render(<Editable label="Project name" defaultValue="Atlas" blurBehavior="none" />);
		await userEvent.click(preview());
		await userEvent.keyboard("Nova");
		await userEvent.tab();
		expect(input()).toHaveValue("Nova");
	});

	it("refuses empty text when required", async () => {
		render(<Editable label="Project name" defaultValue="Atlas" required />);
		await userEvent.click(preview());
		await userEvent.clear(input());
		await userEvent.keyboard("{Enter}");
		expect(input()).toBeInvalid();
		await userEvent.click(document.body);
		expect(preview()).toHaveTextContent("Atlas");
	});

	it("shows the placeholder when empty", () => {
		render(<Editable label="Project name" placeholder="Add a name" />);
		expect(preview()).toHaveTextContent("Add a name");
	});

	it("follows controlled value and editing", async () => {
		const onValueChange = vi.fn();
		const onEditingChange = vi.fn();
		const props = { label: "Project name", value: "Atlas", onValueChange, onEditingChange };
		const { rerender } = render(<Editable {...props} editing={false} />);
		await userEvent.click(preview());
		expect(onEditingChange).toHaveBeenLastCalledWith(true);
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		rerender(<Editable {...props} editing />);
		await userEvent.keyboard("Nova{Enter}");
		expect(onValueChange).toHaveBeenCalledWith("Nova");
		expect(onEditingChange).toHaveBeenLastCalledWith(false);
		rerender(<Editable {...props} editing={false} />);
		expect(preview()).toHaveTextContent("Atlas");
	});

	it("submits the committed text, not the draft", async () => {
		render(
			<form data-testid="form">
				<Editable label="Project name" name="project" defaultValue="Atlas" />
			</form>,
		);
		await userEvent.click(preview());
		await userEvent.keyboard("Draft");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect(new FormData(form).getAll("project")).toEqual(["Atlas"]);
	});

	it("honors disabled, maxLength, ref and className", async () => {
		const ref = createRef<HTMLDivElement>();
		const { rerender } = render(
			<Editable ref={ref} label="Project name" className="w-60" disabled />,
		);
		expect(preview()).toBeDisabled();
		expect(ref.current).toHaveClass("w-60");
		rerender(<Editable label="Project name" maxLength={3} />);
		await userEvent.click(preview());
		await userEvent.keyboard("abcdef");
		expect(input()).toHaveValue("abc");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<form data-testid="form">
				<Editable
					label="Project name"
					name="project"
					defaultValue="Atlas"
					onValueChange={onValueChange}
				/>
			</form>,
		);
		const form = screen.getByTestId<HTMLFormElement>("form");
		await userEvent.click(preview());
		await userEvent.keyboard("Nova{Enter}");
		await userEvent.click(preview());
		await userEvent.keyboard("Draft");
		onValueChange.mockClear();
		act(() => form.reset());
		expect(preview()).toHaveTextContent("Atlas");
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		expect([...new FormData(form).entries()]).toEqual([["project", "Atlas"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("keeps a controlled value on reset but drops the draft", async () => {
		render(
			<form data-testid="form">
				<Editable label="Project name" name="project" value="Atlas" editing />
			</form>,
		);
		await userEvent.type(input(), "Draft");
		act(() => screen.getByTestId<HTMLFormElement>("form").reset());
		expect(input()).toHaveValue("Atlas");
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Editable label="Project name" name="e" defaultValue="A" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.click(screen.getByText("A"));
		await userEvent.type(input(), "B{Enter}");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["e", "AB"]]);
	});
});

describe("inside a dialog", () => {
	it("cancels the edit on Escape and leaves the dialog open until the next one", async () => {
		const onOpenChange = vi.fn();
		render(
			<Dialog open onOpenChange={onOpenChange}>
				<DialogContent aria-describedby={undefined}>
					<DialogTitle>Settings</DialogTitle>
					<Editable label="Project name" defaultValue="A" defaultEditing />
				</DialogContent>
			</Dialog>,
		);
		await userEvent.click(input());
		await userEvent.keyboard("B{Escape}");
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		expect(onOpenChange).not.toHaveBeenCalled();
		await userEvent.keyboard("{Escape}");
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	});

	it("leaves the key that ends an IME composition alone in Safari", async () => {
		const onValueChange = vi.fn();
		render(<Editable label="Project name" defaultValue="Atlas" onValueChange={onValueChange} />);
		await userEvent.click(preview());
		await userEvent.keyboard("にほん");
		pressImeKey(input(), "Enter");
		expect(onValueChange).not.toHaveBeenCalled();
		pressImeKey(input(), "Escape");
		expect(input()).toHaveValue("にほん");
	});

	it("saves on the next blur when the owner keeps it open after a save", async () => {
		const onValueChange = vi.fn();
		render(<Editable label="Project name" editing onValueChange={onValueChange} />);
		await userEvent.type(input(), "One{Enter}");
		expect(onValueChange).toHaveBeenLastCalledWith("One");
		await userEvent.type(input(), "Two");
		await userEvent.tab();
		expect(onValueChange).toHaveBeenLastCalledWith("OneTwo");
	});
});
