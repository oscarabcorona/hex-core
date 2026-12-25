// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MaskInput } from "./mask-input.js";

const PHONE = "(999) 999-9999";

/**
 * Render a phone mask and return its input and spies.
 * @returns The input, the change spy and the ref.
 */
function setup(props: Partial<React.ComponentProps<typeof MaskInput>> = {}) {
	const onValueChange = vi.fn();
	const ref = createRef<HTMLInputElement>();
	render(
		<MaskInput
			mask={PHONE}
			aria-label="Phone"
			ref={ref}
			onValueChange={onValueChange}
			{...props}
		/>,
	);
	const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Phone" });
	return { input, onValueChange, ref };
}

describe("MaskInput", () => {
	it("formats while typing and reports raw and formatted text", async () => {
		const { input, onValueChange } = setup();
		await userEvent.type(input, "415555012");
		expect(input).toHaveValue("(415) 555-012");
		expect(onValueChange).toHaveBeenLastCalledWith("415555012", {
			formattedValue: "(415) 555-012",
			complete: false,
		});
		await userEvent.type(input, "3");
		expect(onValueChange).toHaveBeenLastCalledWith("4155550123", {
			formattedValue: "(415) 555-0123",
			complete: true,
		});
	});

	it("ignores characters that do not fit, without moving the caret", async () => {
		const { input, onValueChange } = setup({ defaultValue: "4155550123" });
		await userEvent.type(input, "x", { initialSelectionStart: 3, initialSelectionEnd: 3 });
		expect(input).toHaveValue("(415) 555-0123");
		expect(input.selectionStart).toBe(3);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("keeps the caret after a character typed in the middle", async () => {
		const { input } = setup({ defaultValue: "4155501" });
		await userEvent.type(input, "9", { initialSelectionStart: 2, initialSelectionEnd: 2 });
		expect(input).toHaveValue("(491) 555-01");
		expect(input.selectionStart).toBe(3);
	});

	it("types past punctuation when the caret is in front of it", async () => {
		const { input } = setup({ defaultValue: "415555" });
		await userEvent.type(input, "9", { initialSelectionStart: 4, initialSelectionEnd: 4 });
		expect(input).toHaveValue("(415) 955-5");
		expect(input.selectionStart).toBe(7);
	});

	it("keeps the caret when deleting in the middle", async () => {
		const { input } = setup({ defaultValue: "4155550123" });
		await userEvent.type(input, "{Backspace}", {
			initialSelectionStart: 8,
			initialSelectionEnd: 8,
		});
		expect(input).toHaveValue("(415) 550-123");
		expect(input.selectionStart).toBe(7);
	});

	it("deletes the digit before punctuation with Backspace", async () => {
		const { input } = setup({ defaultValue: "4175550123" });
		await userEvent.type(input, "{Backspace}", {
			initialSelectionStart: 6,
			initialSelectionEnd: 6,
		});
		expect(input).toHaveValue("(415) 550-123");
		expect(input.selectionStart).toBe(3);
	});

	it("deletes the digit after punctuation with Delete", async () => {
		const { input } = setup({ defaultValue: "4159550123" });
		await userEvent.type(input, "{Delete}", {
			initialSelectionStart: 4,
			initialSelectionEnd: 4,
		});
		expect(input).toHaveValue("(415) 550-123");
		expect(input.selectionStart).toBe(4);
	});

	it("deletes a selected range", async () => {
		const { input } = setup({ defaultValue: "4155550123" });
		await userEvent.type(input, "{Backspace}", {
			initialSelectionStart: 1,
			initialSelectionEnd: 9,
		});
		expect(input).toHaveValue("(012) 3");
		expect(input.selectionStart).toBe(1);
	});

	it("accepts a paste that carries the mask's own punctuation", async () => {
		const { input, onValueChange } = setup();
		await userEvent.click(input);
		await userEvent.paste("(415) 555-0123");
		expect(input).toHaveValue("(415) 555-0123");
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith("4155550123", expect.anything());
	});

	it("puts the caret after text pasted in the middle", async () => {
		const { input } = setup({ defaultValue: "4123" });
		input.focus();
		input.setSelectionRange(2, 2);
		await userEvent.paste("99");
		expect(input).toHaveValue("(499) 123");
		expect(input.selectionStart).toBe(4);
	});

	it("does not read a literal digit as input", async () => {
		const { input, onValueChange } = setup({ mask: "+1 (999) 999" });
		await userEvent.click(input);
		await userEvent.paste("+1 (415) 555");
		expect(input).toHaveValue("+1 (415) 555");
		await userEvent.clear(input);
		await userEvent.type(input, "12");
		expect(input).toHaveValue("+1 (12");
		expect(onValueChange).toHaveBeenLastCalledWith("12", expect.anything());
	});

	it("supports letter, any and escaped slots", async () => {
		const { input } = setup({ mask: "aa-*\\9" });
		await userEvent.type(input, "1b2c7");
		expect(input).toHaveValue("bc-79");
	});

	it("follows a controlled raw value and rejects changes its owner ignores", async () => {
		const { input, onValueChange } = setup({ value: "415" });
		expect(input).toHaveValue("(415");
		await userEvent.type(input, "5");
		expect(onValueChange).toHaveBeenLastCalledWith("4155", expect.anything());
		expect(input).toHaveValue("(415");
	});

	it("submits the raw text, or the formatted text when asked", () => {
		render(
			<form data-testid="form">
				<MaskInput mask="99/99" aria-label="A" name="raw" defaultValue="1228" />
				<MaskInput
					mask="99/99"
					aria-label="B"
					name="formatted"
					defaultValue="1228"
					submitValue="formatted"
				/>
			</form>,
		);
		const data = new FormData(screen.getByTestId<HTMLFormElement>("form"));
		expect(data.getAll("raw")).toEqual(["1228"]);
		expect(data.getAll("formatted")).toEqual(["12/28"]);
	});

	it("forwards ref, className and native attributes", () => {
		const { input, ref } = setup({ className: "w-40", required: true, disabled: true });
		expect(ref.current).toBe(input);
		expect(input).toHaveClass("w-40");
		expect(input).toBeRequired();
		expect(input).toBeDisabled();
		expect(input).toHaveAttribute("inputmode", "numeric");
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<MaskInput
					form="reset-form"
					mask="99/99"
					aria-label="Expiry"
					name="expiry"
					defaultValue="1228"
					onValueChange={onValueChange}
				/>
			</>,
		);
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Expiry" });
		await userEvent.type(input, "{Backspace}{Backspace}");
		expect(input).toHaveValue("12");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(input).toHaveValue("12/28");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["expiry", "1228"]]);
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.type(input, "{Backspace}", {
			initialSelectionStart: 4,
			initialSelectionEnd: 4,
		});
		expect(input).toHaveValue("12/8");
		expect(input.selectionStart).toBe(2);
	});
});

describe("mixed masks", () => {
	it("keeps the digits when a letter before them is deleted", async () => {
		const { input, onValueChange } = setup({ mask: "aa-9999", defaultValue: "ab1234" });
		await userEvent.type(input, "{Backspace}", {
			initialSelectionStart: 2,
			initialSelectionEnd: 2,
		});
		expect(input).toHaveValue("ab-1234");
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard("c");
		expect(input).toHaveValue("ac-1234");
		expect(onValueChange).toHaveBeenLastCalledWith("ac1234", {
			formattedValue: "ac-1234",
			complete: true,
		});
	});
});

describe("cancelled reset", () => {
	it("keeps the text", async () => {
		render(
			<form onReset={(event) => event.preventDefault()}>
				<MaskInput mask="99/99" aria-label="Expiry" />
				<button type="reset">Reset</button>
			</form>,
		);
		const input = screen.getByRole("textbox", { name: "Expiry" });
		await userEvent.type(input, "12");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(input).toHaveValue("12");
	});
});

describe("a paste that does not fit whole", () => {
	it.each([
		["with a country code", "+1 (415) 555-9876"],
		["with too many digits", "4420 7946 0958 1"],
	])("is refused %s", async (_case, text) => {
		const { input, onValueChange } = setup();
		await userEvent.click(input);
		await userEvent.paste(text);
		expect(input).toHaveValue("");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("leaves the text and the caret where they were", async () => {
		const { input } = setup({ defaultValue: "4155" });
		await userEvent.click(input);
		await userEvent.paste("4155559876");
		expect(input).toHaveValue("(415) 5");
		expect(input.selectionStart).toBe(7);
	});

	it("is accepted when the mask itself has the country code", async () => {
		const { input } = setup({ mask: "+1 (999) 999-9999" });
		await userEvent.click(input);
		await userEvent.paste("+1 415 555 9876");
		expect(input).toHaveValue("+1 (415) 555-9876");
	});

	it("accepts its own formatted text back as the value", async () => {
		/**
		 * Stores the change event's text, as a form library does.
		 * @returns The test component.
		 */
		function Owner() {
			const [text, setText] = useState("");
			return (
				<MaskInput
					mask="+1 (999) 999-9999"
					aria-label="Phone"
					value={text}
					onChange={(event) => setText(event.currentTarget.value)}
				/>
			);
		}
		render(<Owner />);
		const input = screen.getByRole("textbox");
		await userEvent.type(input, "4155550123");
		expect(input).toHaveValue("+1 (415) 555-0123");
	});

	it("keeps a raw value that starts with the same digit as a literal", () => {
		setup({ mask: "+1 (999) 999-9999", value: "1155550123" });
		expect(screen.getByRole("textbox")).toHaveValue("+1 (115) 555-0123");
	});

	it.each(["٤١٥", "۴۱۵", "４１５"])("reads %s as 415", async (digits) => {
		const { input, onValueChange } = setup();
		await userEvent.type(input, digits);
		expect(input).toHaveValue("(415");
		expect(onValueChange).toHaveBeenLastCalledWith("415", {
			formattedValue: "(415",
			complete: false,
		});
	});
});
