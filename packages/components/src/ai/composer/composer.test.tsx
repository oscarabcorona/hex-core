import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Composer, type ComposerProps } from "./composer.js";

/** Composer with its own value, cleared on submit as the docs show. */
function Controlled({ onSubmit, ...props }: Partial<ComposerProps>) {
	const [value, setValue] = React.useState("");
	return (
		<Composer
			{...props}
			value={value}
			onValueChange={setValue}
			onSubmit={(text) => {
				onSubmit?.(text);
				setValue("");
			}}
		/>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("Composer", () => {
	it("names the field from textareaAriaLabel, then placeholder, then a default", () => {
		const props = { value: "", onValueChange: () => undefined, onSubmit: () => undefined };
		const { rerender } = render(<Composer {...props} />);
		expect(screen.getByRole("textbox", { name: "Message" })).toBeInTheDocument();
		rerender(<Composer {...props} placeholder="Ask anything" />);
		expect(screen.getByRole("textbox", { name: "Ask anything" })).toBeInTheDocument();
		rerender(<Composer {...props} placeholder="Ask anything" textareaAriaLabel="Prompt" />);
		expect(screen.getByRole("textbox", { name: "Prompt" })).toBeInTheDocument();
	});

	it("submits the trimmed value on Enter and adds a line on Shift+Enter", async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn();
		render(<Controlled onSubmit={onSubmit} />);
		const field = screen.getByRole("textbox");
		await user.type(field, " one{Shift>}{Enter}{/Shift}two ");
		expect(field).toHaveValue(" one\ntwo ");
		expect(onSubmit).not.toHaveBeenCalled();
		await user.keyboard("{Enter}");
		expect(onSubmit).toHaveBeenCalledExactlyOnceWith("one\ntwo");
		expect(field).toHaveValue("");
	});

	it("does not submit blank text, and submits from its button", async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn();
		render(
			<Controlled onSubmit={onSubmit}>
				<button type="submit">Send</button>
			</Controlled>,
		);
		await user.type(screen.getByRole("textbox"), "  {Enter}");
		expect(onSubmit).not.toHaveBeenCalled();
		await user.type(screen.getByRole("textbox"), "hi");
		await user.click(screen.getByRole("button", { name: "Send" }));
		expect(onSubmit).toHaveBeenCalledExactlyOnceWith("hi");
	});

	it("leaves Enter alone with submitOnEnter off", async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn();
		render(<Controlled onSubmit={onSubmit} submitOnEnter={false} />);
		await user.type(screen.getByRole("textbox"), "a{Enter}b");
		expect(screen.getByRole("textbox")).toHaveValue("a\nb");
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("does not submit on the Enter that confirms an IME composition", () => {
		const onSubmit = vi.fn();
		render(<Composer value="日本" onValueChange={() => undefined} onSubmit={onSubmit} />);
		const field = screen.getByRole("textbox");
		fireEvent.keyDown(field, { key: "Enter", isComposing: true });
		// Safari ends the composition first, so only the key code tells.
		fireEvent.keyDown(field, { key: "Enter", keyCode: 229 });
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.keyDown(field, { key: "Enter", keyCode: 13 });
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it("grows and shrinks with its text", () => {
		let height = 108;
		vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(() => height);
		const props = { onValueChange: () => undefined, onSubmit: () => undefined };
		const { rerender } = render(<Composer {...props} value={"a\nb\nc\nd"} />);
		expect(screen.getByRole("textbox")).toHaveStyle({ height: "108px" });
		height = 36;
		rerender(<Composer {...props} value="" />);
		expect(screen.getByRole("textbox")).toHaveStyle({ height: "36px" });
	});

	it("does not collapse while it is hidden and has no size", () => {
		vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(0);
		render(<Composer value="a" onValueChange={() => undefined} onSubmit={() => undefined} />);
		expect(screen.getByRole("textbox").style.height).toBe("auto");
	});

	it("uses 16px text on small screens, so iOS does not zoom in", () => {
		render(<Controlled />);
		expect(screen.getByRole("textbox")).toHaveClass("text-base", "md:text-sm");
	});
});

describe("Composer: disabled", () => {
	it("locks the field and does not submit", () => {
		const onSubmit = vi.fn();
		render(<Composer value="hi" onValueChange={() => undefined} onSubmit={onSubmit} disabled aria-label="Chat" />);
		expect(screen.getByRole("textbox")).toBeDisabled();
		fireEvent.submit(screen.getByRole("form", { name: "Chat" }));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	/** Browsers move focus to the body when a focused field is disabled. The test DOM does not. */
	function lock(rerender: (ui: React.ReactElement) => void) {
		rerender(<Controlled disabled />);
		const other = document.body.appendChild(document.createElement("button"));
		other.focus();
		other.remove();
		expect(document.body).toHaveFocus();
	}

	it("gives focus back when it unlocks", () => {
		const { rerender } = render(<Controlled />);
		screen.getByRole("textbox").focus();
		lock(rerender);
		rerender(<Controlled />);
		expect(screen.getByRole("textbox")).toHaveFocus();
	});

	it("does not take focus it did not have, or that has moved on", () => {
		const { rerender } = render(<Controlled />);
		lock(rerender);
		rerender(<Controlled />);
		expect(document.body).toHaveFocus();

		render(<button type="button">Elsewhere</button>);
		screen.getByRole("textbox").focus();
		lock(rerender);
		screen.getByRole("button").focus();
		rerender(<Controlled />);
		expect(screen.getByRole("button")).toHaveFocus();
	});
});
