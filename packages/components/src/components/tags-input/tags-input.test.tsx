// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { TagsInput } from "./tags-input.js";

const input = () => screen.getByRole("textbox", { name: "Topics" });
const removeButton = (tag: string) => screen.getByRole("button", { name: `Remove ${tag}` });
/**
 * Read the tags on screen.
 * @returns Their texts, in order
 */
function tags(): string[] {
	const list = screen.queryByRole("list", { name: "Tags" });
	return list ? within(list).getAllByRole("listitem").map((item) => item.textContent ?? "") : [];
}

describe("TagsInput", () => {
	it("shows tags in a named list beside a named input", () => {
		render(<TagsInput aria-label="Topics" defaultValue={["react", "css"]} placeholder="Add" />);
		expect(tags()).toEqual(["react", "css"]);
		expect(input()).not.toHaveAttribute("placeholder");
	});

	it("adds with Enter and with a comma", async () => {
		const onValueChange = vi.fn();
		render(<TagsInput aria-label="Topics" onValueChange={onValueChange} />);
		await userEvent.type(input(), " react {Enter}css,");
		expect(onValueChange.mock.calls).toEqual([[["react"]], [["react", "css"]]]);
		expect(tags()).toEqual(["react", "css"]);
		expect(input()).toHaveValue("");
		expect(screen.getByText("css added")).toBeInTheDocument();
	});

	it("splits pasted text on delimiters and line breaks", async () => {
		render(<TagsInput aria-label="Topics" delimiters={[",", ";"]} />);
		await userEvent.click(input());
		await userEvent.paste("one, two;three");
		await userEvent.paste("four\nfive\n");
		expect(tags()).toEqual(["one", "two", "three", "four", "five"]);
	});

	it("submits the form with Enter only when nothing is typed", async () => {
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<TagsInput aria-label="Topics" />
				<button type="submit">Save</button>
			</form>,
		);
		await userEvent.type(input(), "a{Enter}");
		expect(onSubmit).not.toHaveBeenCalled();
		await userEvent.type(input(), "{Enter}");
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it("removes the last tag with Backspace in the empty input", async () => {
		render(<TagsInput aria-label="Topics" defaultValue={["a", "b"]} />);
		await userEvent.type(input(), "x{Backspace}");
		expect(tags()).toEqual(["a", "b"]);
		await userEvent.keyboard("{Backspace}");
		expect(tags()).toEqual(["a"]);
		expect(input()).toHaveFocus();
	});

	it("moves between tags with the arrow keys, Home and End", async () => {
		render(<TagsInput aria-label="Topics" defaultValue={["a", "b", "c"]} />);
		await userEvent.tab();
		expect(input()).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(removeButton("c")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(removeButton("b")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		expect(removeButton("c")).toHaveFocus();
		await userEvent.keyboard("{Home}");
		expect(removeButton("a")).toHaveFocus();
		await userEvent.keyboard("{End}");
		expect(input()).toHaveFocus();
	});

	it("keeps focus nearby after removing from a tag", async () => {
		render(<TagsInput aria-label="Topics" defaultValue={["a", "b", "c", "d"]} />);
		await userEvent.tab();
		await userEvent.keyboard("{Home}{Delete}");
		expect(tags()).toEqual(["b", "c", "d"]);
		expect(removeButton("b")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}{Backspace}");
		expect(tags()).toEqual(["b", "d"]);
		expect(removeButton("b")).toHaveFocus();
		await userEvent.keyboard("{Enter}");
		expect(tags()).toEqual(["d"]);
		expect(input()).toHaveFocus();
	});

	it("refuses duplicates, ignoring case, and keeps the text", async () => {
		const onReject = vi.fn();
		render(<TagsInput aria-label="Topics" defaultValue={["React"]} onReject={onReject} />);
		await userEvent.type(input(), "react{Enter}");
		expect(tags()).toEqual(["React"]);
		expect(input()).toHaveValue("react");
		expect(input()).toBeInvalid();
		expect(input()).toHaveAccessibleDescription("react is already in the list");
		expect(onReject).toHaveBeenCalledWith("react", "duplicate");
		await userEvent.type(input(), "x");
		expect(input()).not.toBeInvalid();
	});

	it("accepts duplicates when allowed", async () => {
		render(<TagsInput aria-label="Topics" defaultValue={["a"]} allowDuplicates />);
		await userEvent.type(input(), "a{Enter}");
		expect(tags()).toEqual(["a", "a"]);
	});

	it("stops at maxTags", async () => {
		const onReject = vi.fn();
		render(<TagsInput aria-label="Topics" maxTags={2} onReject={onReject} />);
		await userEvent.type(input(), "a,b,c,");
		expect(tags()).toEqual(["a", "b"]);
		expect(onReject).toHaveBeenCalledWith("c", "limit");
		expect(screen.getByRole("alert")).toHaveTextContent("You can add up to 2");
	});

	it("shows the message from validate", async () => {
		const validate = (tag: string) => tag.includes("@") || "Enter an email address";
		render(<TagsInput aria-label="Topics" validate={validate} />);
		await userEvent.type(input(), "ada{Enter}");
		expect(screen.getByRole("alert")).toHaveTextContent("Enter an email address");
		await userEvent.type(input(), "@x.dev{Enter}");
		expect(tags()).toEqual(["ada@x.dev"]);
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("adds the unfinished text on blur unless told not to", async () => {
		const { rerender } = render(<TagsInput aria-label="Topics" />);
		await userEvent.type(input(), "a");
		await userEvent.tab();
		expect(tags()).toEqual(["a"]);
		rerender(<TagsInput aria-label="Topics" addOnBlur={false} />);
		await userEvent.type(input(), "b");
		await userEvent.tab();
		expect(tags()).toEqual(["a"]);
		expect(input()).toHaveValue("b");
	});

	it("follows a controlled value", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(
			<TagsInput aria-label="Topics" value={["a"]} onValueChange={onValueChange} />,
		);
		await userEvent.click(removeButton("a"));
		expect(onValueChange).toHaveBeenCalledWith([]);
		expect(tags()).toEqual(["a"]);
		rerender(<TagsInput aria-label="Topics" value={["b"]} />);
		expect(tags()).toEqual(["b"]);
	});

	it("cannot be changed when disabled or read-only", () => {
		const { rerender } = render(<TagsInput aria-label="Topics" defaultValue={["a"]} disabled />);
		expect(input()).toBeDisabled();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		rerender(<TagsInput aria-label="Topics" readOnly />);
		expect(input()).toHaveAttribute("readonly");
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("submits every tag and is only missing while empty", async () => {
		render(
			<form aria-label="f">
				<TagsInput aria-label="Topics" name="topics" required />
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(form.checkValidity()).toBe(false);
		await userEvent.type(input(), "a,b,");
		expect(form.checkValidity()).toBe(true);
		expect([...new FormData(form).entries()]).toEqual([
			["topics", "a"],
			["topics", "b"],
		]);
	});

	it("forwards ref to the input and className to the box", () => {
		const ref = React.createRef<HTMLInputElement>();
		const { container } = render(<TagsInput ref={ref} aria-label="Topics" className="custom" />);
		expect(ref.current).toBe(input());
		expect(container.querySelector(".custom")).toContainElement(ref.current);
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: string[]; onChange: (value: string[]) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: string[]) => {
			setValue(next);
			onChange(next);
		};
		return <TagsInput aria-label="Topics" name="t" value={value} onValueChange={handleChange} addOnBlur={false} />;
	}

	/**
	 * Reset the form the way the browser does: the event, then the native inputs.
	 * @returns What the form would submit afterwards
	 */
	function resetForm(): [string, FormDataEntryValue][] {
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		act(() => form.reset());
		return [...new FormData(form).entries()];
	}

	it("returns to the default without reporting a change", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<TagsInput aria-label="Topics" name="t" defaultValue={["a"]} onValueChange={onChange} />
			</form>,
		);
		await userEvent.type(input(), "b,a,");
		expect(tags()).toEqual(["a", "b"]);
		expect(input()).toHaveValue("a");
		expect(screen.getByRole("alert")).toBeInTheDocument();
		onChange.mockClear();
		expect(resetForm()).toEqual([["t", "a"]]);
		expect(tags()).toEqual(["a"]);
		expect(input()).toHaveValue("");
		expect(input()).not.toBeInvalid();
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial={["a"]} onChange={onChange} />
			</form>,
		);
		await userEvent.type(input(), "b,rest");
		onChange.mockClear();
		expect(resetForm()).toEqual([
			["t", "a"],
			["t", "b"],
		]);
		expect(tags()).toEqual(["a", "b"]);
		expect(input()).toHaveValue("");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("inside a form", () => {
	/**
	 * Find the form.
	 * @returns The form; throws when it is missing
	 */
	function getForm(): HTMLFormElement {
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		return form;
	}

	it("stays invalid while required and holding only text that is not a tag", async () => {
		render(
			<form aria-label="f">
				<TagsInput
					aria-label="Topics"
					name="t"
					required
					validate={(tag) => tag.length >= 3 || "Too short"}
				/>
			</form>,
		);
		await userEvent.type(input(), "ab{Enter}");
		expect(input()).toHaveValue("ab");
		expect(getForm().checkValidity()).toBe(false);
		await userEvent.type(input(), "c");
		expect(getForm().checkValidity()).toBe(false);
		await userEvent.keyboard("{Enter}");
		expect(tags()).toEqual(["abc"]);
		expect(getForm().checkValidity()).toBe(true);
	});

	it("names the missing tag with labels.required", async () => {
		render(
			<TagsInput aria-label="Topics" required addOnBlur={false} labels={{ required: "Falta uno" }} />,
		);
		await userEvent.type(input(), "ab");
		const field = input();
		if (!(field instanceof HTMLInputElement)) throw new Error("no input");
		expect(field.validationMessage).toBe("Falta uno");
	});

	it("belongs to the form named by the form prop", async () => {
		render(
			<>
				<form id="outer" aria-label="f" />
				<TagsInput aria-label="Topics" form="outer" name="t" defaultValue={["a"]} />
			</>,
		);
		await userEvent.type(input(), "b{Enter}");
		expect(new FormData(getForm()).getAll("t")).toEqual(["a", "b"]);
		act(() => getForm().reset());
		expect(new FormData(getForm()).getAll("t")).toEqual(["a"]);
	});

	it("keeps its tags when the reset is cancelled", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<TagsInput aria-label="Topics" name="t" />
			</form>,
		);
		await userEvent.type(input(), "a{Enter}");
		act(() => getForm().reset());
		expect(tags()).toEqual(["a"]);
	});
});

describe("typing", () => {
	it("does not split a refused paste again on the next key", async () => {
		const onReject = vi.fn();
		render(<TagsInput aria-label="Topics" defaultValue={["a", "b"]} onReject={onReject} />);
		await userEvent.click(input());
		await userEvent.paste("a,b");
		const refused = onReject.mock.calls.length;
		expect(input()).toHaveValue("a, b");
		await userEvent.keyboard("x");
		expect(input()).toHaveValue("a, bx");
		expect(tags()).toEqual(["a", "b"]);
		expect(onReject).toHaveBeenCalledTimes(refused);
	});

	it("swaps Left and Right in right-to-left text", async () => {
		render(<TagsInput aria-label="Topics" defaultValue={["a", "b"]} />);
		input().style.direction = "rtl";
		removeButton("b").style.direction = "rtl";
		await userEvent.click(input());
		await userEvent.keyboard("{ArrowRight}");
		expect(removeButton("b")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		expect(input()).toHaveFocus();
	});
});

describe("input methods", () => {
	it("waits for the finished text before it looks for a delimiter", () => {
		const onValueChange = vi.fn();
		render(<TagsInput aria-label="Topics" delimiters={[" "]} onValueChange={onValueChange} />);
		fireEvent.compositionStart(input());
		fireEvent.change(input(), { target: { value: "ni h" } });
		expect(onValueChange).not.toHaveBeenCalled();
		expect(input()).toHaveValue("ni h");
		fireEvent.compositionEnd(input());
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(["ni", "h"]);
		expect(input()).toHaveValue("");
	});

	it("keeps finished text without a delimiter as text", () => {
		render(<TagsInput aria-label="Topics" delimiters={[" "]} />);
		fireEvent.compositionStart(input());
		fireEvent.change(input(), { target: { value: "ni h" } });
		fireEvent.change(input(), { target: { value: "你好" } });
		fireEvent.compositionEnd(input());
		expect(input()).toHaveValue("你好");
		expect(tags()).toEqual([]);
	});

	it("ignores the Enter that confirms a candidate in Safari", () => {
		render(<TagsInput aria-label="Topics" />);
		fireEvent.change(input(), { target: { value: "日本" } });
		fireEvent.keyDown(input(), { key: "Enter", keyCode: 229 });
		expect(tags()).toEqual([]);
		fireEvent.keyDown(input(), { key: "Enter", keyCode: 13 });
		expect(tags()).toEqual(["日本"]);
	});
});

describe("pasting several lines", () => {
	it("replaces the selected text", async () => {
		render(<TagsInput aria-label="Topics" />);
		await userEvent.type(input(), "wrong");
		await userEvent.tripleClick(input());
		await userEvent.paste("a\nb");
		expect(tags()).toEqual(["a", "b"]);
	});
});
