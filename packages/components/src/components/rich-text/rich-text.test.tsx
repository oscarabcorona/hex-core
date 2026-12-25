import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ComponentProps, StrictMode, createRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RichText, type RichTextJSON, type RichTextProps } from "./rich-text.js";

/**
 * Waits for the text box and for the end of loading: Tiptap adds the box just
 * before React draws the toolbar.
 * @returns The text box.
 */
async function findEditor() {
	const editor = await screen.findByRole("textbox");
	await waitFor(() => expect(document.querySelector('[data-state="loading"]')).toBeNull());
	return editor;
}

/**
 * Renders the editor and waits until the libraries are loaded.
 * @returns The render result and the text box.
 */
async function open(props: RichTextProps = {}) {
	const view = render(<RichText aria-label="Body" {...props} />);
	return { ...view, editor: await findEditor() };
}

const DOCUMENT: RichTextJSON = {
	type: "doc",
	content: [{ type: "paragraph", content: [{ type: "text", text: "stored" }] }],
};

const tool = (name: string) => screen.getByRole("button", { name });

/** Selects the whole document through the editor's own shortcut. */
async function selectAll(editor: HTMLElement) {
	act(() => editor.focus());
	await act(async () => {
		fireEvent.keyDown(editor, { key: "a", ctrlKey: true, metaKey: false });
	});
}

/**
 * Reads what the form would send.
 * @returns The value of the `body` field, or null when it is left out.
 */
function formHtml(container: HTMLElement): FormDataEntryValue | null {
	const form = container.querySelector("form");
	return form ? new FormData(form).get("body") : null;
}

describe("RichText loading", () => {
	it("renders a loading state on the server and in the browser", async () => {
		expect(renderToString(<RichText defaultValue="<p>x</p>" />)).toContain("Loading editor");
		render(<RichText aria-label="Body" />);
		expect(screen.getByRole("status")).toHaveTextContent("Loading editor");
		expect(await findEditor()).toHaveAttribute("contenteditable", "true");
		expect(screen.queryByRole("status")).toBeNull();
	});

	it("sends the first value with the form while it loads", async () => {
		const { container } = render(
			<form>
				<RichText name="body" defaultValue="<p>early</p>" />
			</form>,
		);
		expect(formHtml(container)).toBe("<p>early</p>");
		await findEditor();
	});

	it("creates one working editor in strict mode", async () => {
		const { container } = render(
			<StrictMode>
				<RichText aria-label="Body" defaultValue="<p>once</p>" />
			</StrictMode>,
		);
		await screen.findByRole("toolbar");
		expect(container.querySelectorAll("[role=textbox]")).toHaveLength(1);
		expect(screen.getByRole("textbox")).toHaveTextContent("once");
	});

	describe("without the library", () => {
		afterEach(() => {
			vi.doUnmock("@tiptap/react");
			vi.resetModules();
		});

		it("says which packages are missing and keeps the form value", async () => {
			vi.doMock("@tiptap/react", () => {
				throw new Error("Cannot find package");
			});
			const { container } = render(
				<form>
					<RichText name="body" defaultValue="<p>kept</p>" />
				</form>,
			);
			expect(await screen.findByRole("alert")).toHaveTextContent("@tiptap/react, @tiptap/starter-kit and @tiptap/pm");
			expect(formHtml(container)).toBe("<p>kept</p>");
			expect(screen.queryByRole("toolbar")).toBeNull();
		});

		it("leaves a JSON document out of the form, and blocks it only when required", async () => {
			vi.doMock("@tiptap/react", () => {
				throw new Error("Cannot find package");
			});
			const view = (required: boolean) => (
				<form>
					<RichText name="body" required={required} defaultValue={DOCUMENT} />
				</form>
			);
			const { container, rerender } = render(view(false));
			await screen.findByRole("alert");
			expect(formHtml(container)).toBeNull();
			expect(container.querySelector("form")?.checkValidity()).toBe(true);
			rerender(view(true));
			expect(formHtml(container)).toBeNull();
			expect(container.querySelector("form")?.checkValidity()).toBe(false);
		});
	});

	it("holds the form back until a JSON document has loaded", async () => {
		const { container } = render(
			<form>
				<RichText name="body" defaultValue={DOCUMENT} />
			</form>,
		);
		const form = container.querySelector("form");
		// Missing and not empty, so nobody takes it for a cleared document.
		expect(formHtml(container)).toBeNull();
		expect(form?.checkValidity()).toBe(false);
		await findEditor();
		expect(formHtml(container)).toBe("<p>stored</p>");
		expect(form?.checkValidity()).toBe(true);
	});
});

describe("RichText toolbar", () => {
	it.each([
		["Bold", "<p><strong>text</strong></p>"],
		["Italic", "<p><em>text</em></p>"],
		["Strikethrough", "<p><s>text</s></p>"],
		["Inline code", "<p><code>text</code></p>"],
		["H2, Heading 2", "<h2>text</h2>"],
		["Bulleted list", "<ul><li><p>text</p></li></ul>"],
		["Numbered list", "<ol><li><p>text</p></li></ol>"],
		["Quote", "<blockquote><p>text</p></blockquote>"],
		["Code block", "<pre><code>text</code></pre>"],
	])("%s formats the selection and toggles off", async (name, html) => {
		const onValueChange = vi.fn();
		const { editor } = await open({ defaultValue: "<p>text</p>", onValueChange });
		await selectAll(editor);
		expect(tool(name)).toHaveAttribute("aria-pressed", "false");
		await userEvent.click(tool(name));
		expect(onValueChange.mock.lastCall?.[0]).toBe(html);
		expect(tool(name)).toHaveAttribute("aria-pressed", "true");
		await userEvent.click(tool(name));
		expect(onValueChange.mock.lastCall?.[0]).toBe("<p>text</p>");
	});

	it("gives JSON, plain text and emptiness with each change", async () => {
		const onValueChange = vi.fn();
		const { editor } = await open({ defaultValue: "<p>text</p>", onValueChange });
		expect(onValueChange).not.toHaveBeenCalled();
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		expect(onValueChange.mock.lastCall?.[1]).toEqual({
			json: {
				type: "doc",
				content: [{ type: "paragraph", content: [{ type: "text", text: "text", marks: [{ type: "bold" }] }] }],
			},
			text: "text",
			isEmpty: false,
		});
	});

	it("undoes and redoes, and keeps the button focusable when there is nothing left", async () => {
		const { editor } = await open({ defaultValue: "<p>text</p>" });
		expect(tool("Undo")).toHaveAttribute("aria-disabled", "true");
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		act(() => tool("Undo").focus());
		await userEvent.keyboard("{Enter}");
		expect(editor.querySelector("strong")).toBeNull();
		expect(tool("Undo")).toHaveFocus();
		expect(tool("Undo")).toHaveAttribute("aria-disabled", "true");
		await userEvent.click(tool("Redo"));
		expect(editor.querySelector("strong")).not.toBeNull();
	});

	it("is one tab stop with arrow keys, Home and End", async () => {
		await open();
		const toolbar = screen.getByRole("toolbar", { name: "Formatting" });
		await userEvent.tab();
		expect(tool("Bold")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(tool("Italic")).toHaveFocus());
		await userEvent.keyboard("{End}");
		await waitFor(() => expect(tool("Redo")).toHaveFocus());
		await userEvent.keyboard("{Home}");
		await waitFor(() => expect(tool("Bold")).toHaveFocus());
		await userEvent.tab();
		expect(toolbar).not.toContainElement(screen.getByRole("textbox"));
		expect(screen.getByRole("textbox")).toHaveFocus();
	});

	it("stays on the toolbar after Enter and goes to the text after a click", async () => {
		const { editor } = await open({ defaultValue: "<p>text</p>" });
		act(() => tool("Bold").focus());
		await userEvent.keyboard("{Enter}");
		expect(tool("Bold")).toHaveFocus();
		await userEvent.click(tool("Italic"));
		await waitFor(() => expect(editor).toHaveFocus());
	});

	it("shows only the chosen tools", async () => {
		await open({ tools: ["bold", "link"], toolbarLabel: "Style" });
		const buttons = within(screen.getByRole("toolbar", { name: "Style" })).getAllByRole("button");
		expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(["Bold", "Add link"]);
	});

	it("names each button after what it shows", async () => {
		await open({ labels: { tools: { "heading-1": "Título grande", "heading-2": "Título H2", bold: "Negrita" } } });
		expect(tool("H1, Título grande")).toHaveTextContent("H1");
		expect(tool("Título H2")).toHaveTextContent("H2");
		expect(tool("H3, Heading 3")).toHaveTextContent("H3");
		expect(tool("Negrita")).toBeInTheDocument();
	});

	it("can be translated", async () => {
		const labels = {
			loading: "Cargando…",
			addLink: "Agregar enlace",
			linkAddress: "Dirección",
			apply: "Aplicar",
			invalidLink: "Dirección no válida.",
		};
		render(<RichText labels={labels} />);
		expect(screen.getByRole("status")).toHaveTextContent("Cargando…");
		await userEvent.click(await screen.findByRole("button", { name: "Agregar enlace" }));
		await userEvent.click(tool("Aplicar"));
		expect(screen.getByRole("textbox", { name: "Dirección" })).toHaveAccessibleDescription("Dirección no válida.");
	});

	it("has no toolbar without tools", async () => {
		await open({ tools: [] });
		expect(screen.queryByRole("toolbar")).toBeNull();
	});
});

describe("RichText links", () => {
	/**
	 * Selects everything and links it.
	 * @returns The open editor and its change spy.
	 */
	async function addLink(url: string, defaultValue = "<p>text</p>") {
		const onValueChange = vi.fn();
		const view = await open({ defaultValue, onValueChange });
		await selectAll(view.editor);
		await userEvent.click(tool("Add link"));
		await userEvent.type(screen.getByRole("textbox", { name: "Link address" }), `${url}{Enter}`);
		return { ...view, onValueChange };
	}

	it.each([
		["example.com/a?b=1", "https://example.com/a?b=1"],
		["http://example.com", "http://example.com"],
		["ana@example.com", "mailto:ana@example.com"],
		["/docs", "/docs"],
	])("links %s to %s", async (typed, href) => {
		const { editor } = await addLink(typed);
		const link = editor.querySelector("a");
		expect(link).toHaveAttribute("href", href);
		expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it.each(["javascript:alert(1)", "data:text/html,x", "two words", " "])("refuses %s", async (typed) => {
		const { onValueChange } = await addLink(typed);
		expect(screen.getByRole("textbox", { name: "Link address" })).toHaveAccessibleDescription(/Enter a web address/);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("checks a hostile pasted address without hanging", async () => {
		const { editor } = await open({ defaultValue: "<p>abc</p>" });
		await selectAll(editor);
		await userEvent.click(tool("Add link"));
		const address = screen.getByRole("textbox", { name: "Link address" });
		await userEvent.click(address);
		// Took exponential time, so a few dozen repetitions froze the page.
		await userEvent.paste(`${"!.".repeat(5000)}@ x`);
		await userEvent.keyboard("{Enter}");
		expect(address).toBeInTheDocument();
	});

	it("drops unsafe links from the value", async () => {
		const { editor } = await open({
			defaultValue: '<p><a href="javascript:alert(1)">bad</a> <a href="java&#10;script:alert(1)">worse</a> <a href="/ok">ok</a></p>',
		});
		expect([...editor.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual(["/ok"]);
	});

	it("drops unsafe links from a JSON value", async () => {
		const { editor } = await open({
			defaultValue: {
				type: "doc",
				content: [
					{ type: "paragraph", content: [{ type: "text", text: "bad", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
				],
			},
		});
		expect(editor.innerHTML).not.toContain("javascript");
	});

	it("edits and removes an existing link", async () => {
		const { editor } = await open({ defaultValue: '<p><a href="https://a.com">text</a></p>' });
		await selectAll(editor);
		await userEvent.click(tool("Edit link"));
		expect(screen.getByRole("textbox", { name: "Link address" })).toHaveValue("https://a.com");
		await userEvent.click(screen.getByRole("button", { name: "Remove link" }));
		expect(editor.querySelector("a")).toBeNull();
	});

	it("inserts the address as text when nothing is selected", async () => {
		const onValueChange = vi.fn();
		const { editor } = await open({ onValueChange });
		await userEvent.click(tool("Add link"));
		await userEvent.type(screen.getByRole("textbox", { name: "Link address" }), "example.com");
		await userEvent.click(screen.getByRole("button", { name: "Apply" }));
		expect(editor.querySelector("a")).toHaveTextContent("example.com");
	});

	it("does not need a ref on ToolbarButton, which React 18 would drop", async () => {
		vi.resetModules();
		vi.doMock("../toolbar/toolbar.js", async (importOriginal) => {
			const original = await importOriginal<typeof import("../toolbar/toolbar.js")>();
			return {
				...original,
				ToolbarButton: ({ ref: _ref, ...props }: ComponentProps<typeof original.ToolbarButton>) => (
					<original.ToolbarButton {...props} />
				),
			};
		});
		const { RichText: Fresh } = await import("./rich-text.js");
		render(<Fresh aria-label="Body" />);
		await findEditor();
		await userEvent.click(tool("Add link"));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(tool("Add link")).toHaveFocus());
		vi.doUnmock("../toolbar/toolbar.js");
		vi.resetModules();
	});

	it("returns focus to the button on Escape", async () => {
		await open();
		await userEvent.click(tool("Add link"));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(tool("Add link")).toHaveFocus());
	});

	it("does not submit the form around it", async () => {
		const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
		render(
			<form onSubmit={onSubmit}>
				<RichText aria-label="Body" defaultValue="<p>text</p>" />
			</form>,
		);
		await findEditor();
		await userEvent.click(tool("Add link"));
		await userEvent.type(screen.getByRole("textbox", { name: "Link address" }), "example.com{Enter}");
		await userEvent.click(tool("Bold"));
		expect(onSubmit).not.toHaveBeenCalled();
	});
});

describe("RichText value", () => {
	it("follows a controlled value, in HTML and in JSON", async () => {
		const onValueChange = vi.fn();
		const { editor, rerender } = await open({ value: "<p>one</p>", onValueChange });
		expect(editor).toHaveTextContent("one");
		rerender(<RichText aria-label="Body" value="<h2>two</h2>" onValueChange={onValueChange} />);
		expect(editor.querySelector("h2")).toHaveTextContent("two");
		const json: RichTextJSON = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "three" }] }] };
		rerender(<RichText aria-label="Body" value={json} onValueChange={onValueChange} />);
		expect(editor).toHaveTextContent("three");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("keeps the selection when the parent passes a change back", async () => {
		/**
		 * Passes every change straight back.
		 * @returns A controlled editor.
		 */
		function Host() {
			const [html, setHtml] = useState("<p>text</p>");
			return <RichText aria-label="Body" value={html} onValueChange={setHtml} />;
		}
		render(<Host />);
		const editor = await findEditor();
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		// A lost selection would leave Italic with nothing to format.
		await userEvent.click(tool("Italic"));
		expect(editor.querySelector("strong em, em strong")).toHaveTextContent("text");
	});

	it("ignores a late echo of an earlier change", async () => {
		const seen: string[] = [];
		const onValueChange = (html: string) => seen.push(html);
		const { editor, rerender } = await open({ value: "<p>text</p>", onValueChange });
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		await userEvent.click(tool("Italic"));
		expect(seen).toHaveLength(2);
		rerender(<RichText aria-label="Body" value={seen[0]} onValueChange={onValueChange} />);
		expect(editor.querySelector("em")).not.toBeNull();
		rerender(<RichText aria-label="Body" value={seen[1]} onValueChange={onValueChange} />);
		expect(editor.querySelector("em")).not.toBeNull();
		// Going back to it later is a real change.
		rerender(<RichText aria-label="Body" value={seen[0]} onValueChange={onValueChange} />);
		expect(editor.querySelector("em")).toBeNull();
	});

	it("takes back an edit the parent refuses, and accepts it later", async () => {
		const onValueChange = vi.fn(() => false);
		const view = (value: string) => (
			<form>
				<RichText aria-label="Body" name="body" value={value} onValueChange={onValueChange} />
			</form>
		);
		const { container, rerender } = render(view("<p>text</p>"));
		const editor = await findEditor();
		await selectAll(editor);
		await userEvent.click(tool("H2, Heading 2"));
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(editor.innerHTML).toBe("<p>text</p>");
		expect(formHtml(container)).toBe("<p>text</p>");
		// The parent decides to use it after all: that is not an echo.
		rerender(view("<h2>text</h2>"));
		expect(editor.querySelector("h2")).toHaveTextContent("text");
	});

	it("keeps an uncontrolled edit whatever the handler returns", async () => {
		const { editor } = await open({ defaultValue: "<p>text</p>", onValueChange: () => false });
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		expect(editor.querySelector("strong")).toHaveTextContent("text");
	});

	it("can be cleared by the parent", async () => {
		const { editor, rerender } = await open({ value: "<p>text</p>", placeholder: "Write" });
		expect(screen.queryByText("Write")).toBeNull();
		rerender(<RichText aria-label="Body" value="" placeholder="Write" />);
		expect(editor).toHaveTextContent("");
		expect(screen.getByText("Write")).toBeInTheDocument();
	});

	it("shows the placeholder only over an empty paragraph", async () => {
		const { editor } = await open({ placeholder: "Write" });
		expect(screen.getByText("Write")).toBeInTheDocument();
		expect(editor).toHaveAttribute("aria-placeholder", "Write");
		await userEvent.click(tool("Bulleted list"));
		expect(screen.queryByText("Write")).toBeNull();
	});
});

describe("RichText in a form", () => {
	it("sends the HTML, or nothing when it is empty", async () => {
		const { container } = render(
			<form>
				<RichText aria-label="Body" name="body" defaultValue="<p>text</p>" />
			</form>,
		);
		const editor = await findEditor();
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		expect(formHtml(container)).toBe("<p><strong>text</strong></p>");
		await selectAll(editor);
		await act(async () => {
			fireEvent.keyDown(editor, { key: "Backspace" });
		});
		expect(formHtml(container)).toBe("");
	});

	it("blocks the form when it is required and empty", async () => {
		const { container } = render(
			<form>
				<RichText aria-label="Body" name="body" required />
			</form>,
		);
		const editor = await findEditor();
		expect(editor).toHaveAttribute("aria-required", "true");
		expect(container.querySelector("form")?.checkValidity()).toBe(false);
	});

	it("goes back to the first value when the form is reset", async () => {
		const { container } = render(
			<form>
				<RichText aria-label="Body" name="body" defaultValue="<p>text</p>" />
			</form>,
		);
		const editor = await findEditor();
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		await act(async () => container.querySelector("form")?.reset());
		expect(formHtml(container)).toBe("<p>text</p>");
	});

	it("goes back without a name too, and can be reset again", async () => {
		const { container } = render(
			<form>
				<RichText aria-label="Body" defaultValue="<p>text</p>" />
			</form>,
		);
		const editor = await findEditor();
		for (let round = 0; round < 2; round++) {
			await selectAll(editor);
			await userEvent.click(tool("Bold"));
			expect(editor.innerHTML).toBe("<p><strong>text</strong></p>");
			await act(async () => container.querySelector("form")?.reset());
			expect(editor.innerHTML).toBe("<p>text</p>");
		}
	});

	it("keeps the text when the reset is cancelled", async () => {
		const { container } = render(
			<form onReset={(event) => event.preventDefault()}>
				<RichText aria-label="Body" name="body" defaultValue="<p>text</p>" />
			</form>,
		);
		const editor = await findEditor();
		await selectAll(editor);
		await userEvent.click(tool("Bold"));
		await act(async () => container.querySelector("form")?.reset());
		expect(formHtml(container)).toBe("<p><strong>text</strong></p>");
	});

	it("is left out of the form when disabled", async () => {
		const { container } = render(
			<form>
				<RichText aria-label="Body" name="body" disabled defaultValue="<p>text</p>" />
			</form>,
		);
		const editor = await findEditor();
		expect(editor).toHaveAttribute("contenteditable", "false");
		expect(editor).toHaveAttribute("aria-disabled", "true");
		expect(tool("Bold")).toBeDisabled();
		expect(formHtml(container)).toBeNull();
	});
});

describe("RichText modes and attributes", () => {
	it("switches to read-only and back without losing the text", async () => {
		const { editor, rerender } = await open({ defaultValue: "<p>text</p>" });
		rerender(<RichText aria-label="Body" readOnly />);
		expect(editor).toHaveAttribute("contenteditable", "false");
		expect(editor).toHaveAttribute("aria-readonly", "true");
		expect(editor).toHaveAttribute("tabindex", "0");
		expect(screen.queryByRole("toolbar")).toBeNull();
		rerender(<RichText aria-label="Body" />);
		expect(editor).toHaveAttribute("contenteditable", "true");
		expect(editor).not.toHaveAttribute("aria-readonly");
		expect(editor).toHaveTextContent("text");
		expect(screen.getByRole("toolbar")).toBeInTheDocument();
	});

	it("passes validation attributes to the text box as they change", async () => {
		const { editor, rerender } = await open();
		expect(editor).not.toHaveAttribute("aria-invalid");
		rerender(<RichText aria-label="Body" aria-invalid aria-describedby="help" />);
		expect(editor).toHaveAttribute("aria-invalid", "true");
		expect(editor).toHaveAttribute("aria-describedby", "help");
	});

	it("has text large enough that iOS does not zoom in on focus", async () => {
		const { editor } = await open({ placeholder: "Write" });
		expect(editor).toHaveClass("text-base", "md:text-sm");
		expect(screen.getByText("Write")).toHaveClass("text-base", "md:text-sm");
	});

	it("forwards ref, className and id to the root", async () => {
		const ref = createRef<HTMLDivElement>();
		await open({ ref, className: "mine", id: "rt" });
		expect(ref.current).toHaveClass("mine");
		expect(ref.current).toHaveAttribute("id", "rt");
	});
});
