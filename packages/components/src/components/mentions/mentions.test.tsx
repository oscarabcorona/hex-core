// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { type MentionOption, Mentions, parseMentions } from "./mentions.js";

const PEOPLE: MentionOption[] = [
	{ value: "u1", label: "Ada" },
	{ value: "u2", label: "Ada Lovelace", description: "Engineering" },
	{ value: "u3", label: "Grace Hopper" },
	{ value: "u4", label: "Gone", disabled: true },
];

const box = () => screen.getByRole("textbox", { name: "Comment" });
const activeOption = () => screen.getByRole("option", { selected: true });

describe("parseMentions", () => {
	it("prefers the longest label and reports positions", () => {
		expect(parseMentions("Hi @Ada Lovelace and @Ada.", PEOPLE)).toEqual([
			{ value: "u2", label: "Ada Lovelace", start: 3, end: 16 },
			{ value: "u1", label: "Ada", start: 21, end: 25 },
		]);
	});

	it("skips email addresses, longer words and unknown names", () => {
		expect(parseMentions("me@Ada @Adam @Zoe", PEOPLE)).toEqual([]);
	});

	it("uses the given trigger", () => {
		expect(parseMentions("see #Ada @Ada", PEOPLE, "#")).toEqual([
			{ value: "u1", label: "Ada", start: 4, end: 8 },
		]);
	});
});

describe("Mentions", () => {
	it("is a named textarea with no list until the trigger is typed", async () => {
		render(<Mentions aria-label="Comment" options={PEOPLE} />);
		expect(box()).toHaveAttribute("aria-autocomplete", "list");
		await userEvent.type(box(), "Hello me@");
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
		await userEvent.type(box(), " @");
		const list = screen.getByRole("listbox", { name: "Suggestions" });
		expect(box()).toHaveAttribute("aria-controls", list.id);
		expect(screen.getAllByRole("option")).toHaveLength(4);
		expect(screen.getByText("4 suggestions")).toBeInTheDocument();
		expect(box()).toHaveFocus();
	});

	it("filters, moves and picks with the keyboard", async () => {
		const onValueChange = vi.fn();
		render(<Mentions aria-label="Comment" options={PEOPLE} onValueChange={onValueChange} />);
		await userEvent.type(box(), "Ask @ad");
		expect(screen.getAllByRole("option")).toHaveLength(2);
		expect(activeOption()).toHaveTextContent("Ada");
		expect(box()).toHaveAttribute("aria-activedescendant", activeOption().id);
		await userEvent.keyboard("{ArrowDown}");
		expect(activeOption()).toHaveTextContent("Ada Lovelace");
		await userEvent.keyboard("{ArrowDown}{ArrowUp}{Enter}");
		expect(box()).toHaveValue("Ask @Ada Lovelace ");
		expect(onValueChange).toHaveBeenLastCalledWith("Ask @Ada Lovelace ", [
			{ value: "u2", label: "Ada Lovelace", start: 4, end: 17 },
		]);
		await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
		await userEvent.keyboard("now");
		expect(box()).toHaveValue("Ask @Ada Lovelace now");
	});

	it("picks with Tab, and with a click, but not a disabled option", async () => {
		render(<Mentions aria-label="Comment" options={PEOPLE} />);
		await userEvent.type(box(), "@gr{Tab}");
		expect(box()).toHaveValue("@Grace Hopper ");
		expect(box()).toHaveFocus();
		await userEvent.keyboard("@");
		await userEvent.click(screen.getByRole("option", { name: "Gone" }));
		expect(box()).toHaveValue("@Grace Hopper @");
		await userEvent.click(screen.getByRole("option", { name: "Ada" }));
		expect(box()).toHaveValue("@Grace Hopper @Ada ");
		expect(box()).toHaveFocus();
	});

	it("inserts in the middle and puts the caret after the mention", async () => {
		render(<Mentions aria-label="Comment" options={PEOPLE} defaultValue="Ask  today" />);
		await userEvent.type(box(), "@gr{Enter}!", {
			initialSelectionStart: 4,
			initialSelectionEnd: 4,
		});
		expect(box()).toHaveValue("Ask @Grace Hopper !today");
	});

	it("closes with Escape and stays closed for that mention", async () => {
		render(<Mentions aria-label="Comment" options={PEOPLE} />);
		await userEvent.type(box(), "@a");
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
		await userEvent.keyboard("d");
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
		await userEvent.keyboard("{Enter}");
		expect(box()).toHaveValue("@ad\n");
		await userEvent.keyboard("@");
		expect(screen.getByRole("listbox")).toBeInTheDocument();
	});

	it("supports another trigger and reports the query", async () => {
		const onQueryChange = vi.fn();
		render(
			<Mentions aria-label="Comment" options={PEOPLE} trigger="#" onQueryChange={onQueryChange} />,
		);
		await userEvent.type(box(), "@a #g");
		expect(onQueryChange.mock.calls.flat()).toEqual(["", "g"]);
		expect(screen.getByRole("listbox")).toBeInTheDocument();
		await userEvent.tab({ shift: true });
		expect(onQueryChange).toHaveBeenLastCalledWith(null);
	});

	it("keeps a picked mention after the options change", async () => {
		const onValueChange = vi.fn();
		const { rerender } = render(<Mentions aria-label="Comment" options={PEOPLE} />);
		await userEvent.type(box(), "@gr{Enter}");
		rerender(<Mentions aria-label="Comment" options={[]} onValueChange={onValueChange} />);
		await userEvent.type(box(), "hi");
		expect(onValueChange.mock.calls.at(-1)?.[1]).toEqual([
			{ value: "u3", label: "Grace Hopper", start: 0, end: 13 },
		]);
	});

	it("follows a controlled value", async () => {
		const onValueChange = vi.fn();
		render(<Mentions aria-label="Comment" options={PEOPLE} value="fixed" onValueChange={onValueChange} />);
		await userEvent.type(box(), "!");
		expect(onValueChange).toHaveBeenCalledWith("fixed!", []);
		expect(box()).toHaveValue("fixed");
	});

	it("is a native form field, and honors disabled, required and aria-invalid", () => {
		const { rerender } = render(
			<form aria-label="f">
				<Mentions
					aria-label="Comment"
					name="comment"
					options={PEOPLE}
					defaultValue="Hi"
					required
					aria-invalid
				/>
			</form>,
		);
		const form = screen.getByRole("form");
		if (!(form instanceof HTMLFormElement)) throw new Error("no form");
		expect(new FormData(form).get("comment")).toBe("Hi");
		expect(box()).toBeRequired();
		expect(box()).toBeInvalid();
		rerender(<Mentions aria-label="Comment" options={PEOPLE} disabled />);
		expect(box()).toBeDisabled();
	});

	it("forwards ref and className to the textarea", () => {
		const ref = React.createRef<HTMLTextAreaElement>();
		render(<Mentions ref={ref} aria-label="Comment" options={PEOPLE} className="custom" />);
		expect(ref.current).toBe(box());
		expect(ref.current).toHaveClass("custom");
	});
});

describe("form reset", () => {
	/**
	 * A consumer that controls the value and does nothing on reset.
	 * @param props - First value, and a spy for changes
	 * @returns The controlled component
	 */
	function Owned({ initial, onChange }: { initial: string; onChange: (value: string) => void }) {
		const [value, setValue] = React.useState(initial);
		const handleChange = (next: string) => {
			setValue(next);
			onChange(next);
		};
		return <Mentions aria-label="Comment" name="c" options={PEOPLE} value={value} onValueChange={handleChange} />;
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
				<Mentions aria-label="Comment" name="c" options={PEOPLE} defaultValue="Hi" onValueChange={onChange} />
			</form>,
		);
		await userEvent.type(box(), " @a");
		expect(screen.getByRole("listbox")).toBeInTheDocument();
		onChange.mockClear();
		expect(resetForm()).toEqual([["c", "Hi"]]);
		expect(box()).toHaveValue("Hi");
		await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
		expect(onChange).not.toHaveBeenCalled();
	});

	it("leaves a controlled value alone", async () => {
		const onChange = vi.fn();
		render(
			<form aria-label="f">
				<Owned initial="Hi" onChange={onChange} />
			</form>,
		);
		await userEvent.type(box(), " you");
		onChange.mockClear();
		expect(resetForm()).toEqual([["c", "Hi you"]]);
		expect(box()).toHaveValue("Hi you");
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe("cancelled form reset", () => {
	it("keeps the value", async () => {
		render(
			<form aria-label="f" onReset={(event) => event.preventDefault()}>
				<Mentions aria-label="Comment" name="m" options={PEOPLE} />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(box(), "hello");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect([...new FormData(screen.getByRole<HTMLFormElement>("form")).entries()]).toEqual([["m", "hello"]]);
	});
});

describe("a label that starts another label", () => {
	const TWO_ANNS: MentionOption[] = [
		{ value: "1", label: "Ann" },
		{ value: "2", label: "Ann Lee" },
	];

	it("stays closed after the pick, so the next Enter is a new line", async () => {
		const onQueryChange = vi.fn();
		render(<Mentions aria-label="Comment" options={TWO_ANNS} onQueryChange={onQueryChange} />);
		await userEvent.type(box(), "@ann{Enter}");
		expect(box()).toHaveValue("@Ann ");
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
		await userEvent.keyboard("{Enter}");
		expect(box()).toHaveValue("@Ann \n");
		await userEvent.keyboard("hi");
		expect(onQueryChange).toHaveBeenLastCalledWith(null);
	});

	it("still knows the pick after text before it changes, and suggests again once it is edited", async () => {
		render(<Mentions aria-label="Comment" options={TWO_ANNS} />);
		await userEvent.type(box(), "@ann{Enter}");
		await userEvent.type(box(), "Hey ", { initialSelectionStart: 0, initialSelectionEnd: 0 });
		expect(box()).toHaveValue("Hey @Ann ");
		await userEvent.type(box(), "l", { initialSelectionStart: 9, initialSelectionEnd: 9 });
		expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
		await userEvent.keyboard("{Backspace}{Backspace}");
		expect(screen.getByRole("listbox")).toBeInTheDocument();
	});
});

describe("right to left", () => {
	it("anchors the list to the right edge of the trigger", async () => {
		const spy = vi
			.spyOn(Element.prototype, "getClientRects")
			.mockImplementation(() => Object.assign([new DOMRect(40, 0, 10, 20)], { item: () => null }));
		const { container } = render(
			<Mentions aria-label="Comment" options={PEOPLE} style={{ direction: "rtl" }} />,
		);
		await userEvent.type(box(), "@");
		expect(container.querySelector("span[aria-hidden]")).toHaveStyle({ left: "50px" });
		spy.mockRestore();
	});
});

describe("undo", () => {
	it("writes a pick through the browser's undo history, over just the typed query", async () => {
		const ranges: string[] = [];
		// jsdom has no execCommand. This one replaces the selection like a browser.
		const execCommand = vi.fn((_command: string, _showUi: boolean, text: string) => {
			const textarea = box();
			if (!(textarea instanceof HTMLTextAreaElement)) return false;
			const { selectionStart, selectionEnd } = textarea;
			ranges.push(textarea.value.slice(selectionStart, selectionEnd));
			textarea.setRangeText(text, selectionStart, selectionEnd, "end");
			textarea.dispatchEvent(new Event("input", { bubbles: true }));
			return true;
		});
		Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
		const onValueChange = vi.fn();
		render(<Mentions aria-label="Comment" options={PEOPLE} onValueChange={onValueChange} />);
		await userEvent.type(box(), `Hi @${PEOPLE[0].label.slice(0, 2)}`);
		onValueChange.mockClear();
		await userEvent.keyboard("{Enter}");
		Reflect.deleteProperty(document, "execCommand");
		expect(execCommand).toHaveBeenCalledExactlyOnceWith(
			"insertText",
			false,
			`@${PEOPLE[0].label} `,
		);
		expect(ranges).toEqual([`@${PEOPLE[0].label.slice(0, 2)}`]);
		expect(box()).toHaveValue(`Hi @${PEOPLE[0].label} `);
		expect(onValueChange).toHaveBeenCalledTimes(1);
	});
});

describe("picking", () => {
	it("stays on its line when a line break follows", async () => {
		const options = [{ value: "ada", label: "Ada" }];
		render(<Mentions aria-label="Comment" defaultValue={"hi \nnext"} options={options} />);
		await userEvent.type(box(), "@ad{Enter}X", { initialSelectionStart: 3, initialSelectionEnd: 3 });
		expect(box()).toHaveValue("hi @Ada X\nnext");
	});

	it("ignores the Enter that confirms an input method in Safari", async () => {
		render(<Mentions aria-label="Comment" options={[{ value: "ada", label: "Ada" }]} />);
		await userEvent.type(box(), "@a");
		fireEvent.keyDown(box(), { key: "Enter", keyCode: 229 });
		expect(box()).toHaveValue("@a");
		fireEvent.keyDown(box(), { key: "Enter", keyCode: 13 });
		expect(box()).toHaveValue("@Ada ");
	});
});
