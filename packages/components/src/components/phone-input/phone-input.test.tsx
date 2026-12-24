// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Field, FieldControl, FieldError, FieldLabel } from "../field/field.js";
import { PHONE_INPUT_COUNTRIES, PhoneInput } from "./phone-input.js";

const number = () => screen.getByRole("textbox", { name: "Mobile" });
const country = () => screen.getByRole("combobox", { name: "Country" });

describe("PhoneInput", () => {
	it("reports E.164 text and leaves the typed text alone", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" onValueChange={onValueChange} />);
		expect(country()).toHaveValue("US");
		await userEvent.type(number(), "(415) 555-0123");
		expect(number()).toHaveValue("(415) 555-0123");
		expect(onValueChange).toHaveBeenLastCalledWith("+14155550123");
	});

	it("drops the domestic prefix from the value but not from the text", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" onValueChange={onValueChange} />);
		await userEvent.type(number(), "020 7946 0958");
		expect(number()).toHaveValue("020 7946 0958");
		expect(onValueChange).toHaveBeenLastCalledWith("+442079460958");
	});

	it("recomputes the value when the country changes", async () => {
		const onValueChange = vi.fn();
		const onCountryChange = vi.fn();
		render(
			<PhoneInput
				aria-label="Mobile"
				onValueChange={onValueChange}
				onCountryChange={onCountryChange}
			/>,
		);
		await userEvent.type(number(), "612345678");
		await userEvent.selectOptions(country(), "ES");
		expect(onCountryChange).toHaveBeenCalledExactlyOnceWith("ES");
		expect(onValueChange).toHaveBeenLastCalledWith("+34612345678");
		expect(country()).toHaveValue("ES");
		expect(number()).toHaveValue("612345678");
	});

	it("switches between countries that share a calling code", async () => {
		const onCountryChange = vi.fn();
		render(
			<PhoneInput
				aria-label="Mobile"
				defaultValue="+14155550123"
				onCountryChange={onCountryChange}
			/>,
		);
		await userEvent.selectOptions(country(), "CA");
		expect(country()).toHaveValue("CA");
		expect(onCountryChange).toHaveBeenCalledWith("CA");
		expect(number()).toHaveValue("4155550123");
	});

	it("selects the country of a pasted international number", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" onValueChange={onValueChange} />);
		await userEvent.click(number());
		await userEvent.paste("+44 20 7946 0958");
		expect(country()).toHaveValue("GB");
		expect(number()).toHaveValue("20 7946 0958");
		expect(onValueChange).toHaveBeenLastCalledWith("+442079460958");
	});

	it("keeps an international number whose country is not listed", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" onValueChange={onValueChange} />);
		await userEvent.click(number());
		await userEvent.paste("+996 312 123456");
		expect(number()).toHaveValue("+996 312 123456");
		expect(onValueChange).toHaveBeenLastCalledWith("+996312123456");
	});

	it("reads the country and national part from a preset value", () => {
		render(<PhoneInput aria-label="Mobile" defaultValue="+351912345678" />);
		expect(country()).toHaveValue("PT");
		expect(number()).toHaveValue("912345678");
	});

	it("follows a controlled value set from outside", async () => {
		/**
		 * Owns the value and can replace it.
		 * @returns The test component.
		 */
		function Controlled() {
			const [value, setValue] = useState("");
			return (
				<>
					<PhoneInput aria-label="Mobile" value={value} onValueChange={setValue} />
					<button type="button" onClick={() => setValue("+442079460958")}>
						Fill
					</button>
				</>
			);
		}
		render(<Controlled />);
		await userEvent.type(number(), "415");
		expect(number()).toHaveValue("415");
		await userEvent.click(screen.getByRole("button", { name: "Fill" }));
		expect(country()).toHaveValue("GB");
		expect(number()).toHaveValue("2079460958");
	});

	it("reports an empty string once the number is deleted", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" defaultValue="+14155" onValueChange={onValueChange} />);
		await userEvent.clear(number());
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(country()).toHaveValue("US");
	});

	it("uses 16px text on phones in both fields, so iOS does not zoom in on focus", () => {
		render(<PhoneInput aria-label="Mobile" />);
		expect(country()).toHaveClass("text-base", "md:text-sm");
		expect(number()).toHaveClass("text-base", "md:text-sm");
	});

	it("offers only the countries it is given", () => {
		render(
			<PhoneInput
				aria-label="Mobile"
				countries={[{ code: "FJ", name: "Fiji", dialCode: "679" }]}
				countryLabel="Country"
			/>,
		);
		expect(screen.getAllByRole("option")).toHaveLength(1);
		expect(screen.getByRole("option", { name: "Fiji (+679)" })).toBeInTheDocument();
	});

	it("submits one E.164 field, and honors disabled, ref and className", () => {
		const ref = createRef<HTMLInputElement>();
		const { rerender } = render(
			<form data-testid="form">
				<PhoneInput
					ref={ref}
					aria-label="Mobile"
					name="mobile"
					defaultValue="+14155550123"
					className="w-60"
				/>
			</form>,
		);
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect(new FormData(form).getAll("mobile")).toEqual(["+14155550123"]);
		expect(ref.current).toBe(number());
		expect(screen.getByRole("group")).toHaveClass("w-60");
		rerender(<PhoneInput aria-label="Mobile" disabled />);
		expect(number()).toBeDisabled();
		expect(country()).toBeDisabled();
	});

	it("ships a country list with unique codes and digit-only calling codes", () => {
		const codes = PHONE_INPUT_COUNTRIES.map((item) => item.code);
		expect(new Set(codes).size).toBe(codes.length);
		for (const item of PHONE_INPUT_COUNTRIES) expect(item.dialCode).toMatch(/^[1-9]\d{0,2}$/);
	});

	it("goes back to its default value when the form is reset", async () => {
		const onValueChange = vi.fn();
		render(
			<>
				<form data-testid="form" id="reset-form">
					<button type="reset">Reset</button>
				</form>
				<PhoneInput
					form="reset-form"
					aria-label="Mobile"
					name="mobile"
					defaultValue="+442079460958"
					onValueChange={onValueChange}
				/>
			</>,
		);
		await userEvent.selectOptions(country(), "ES");
		await userEvent.type(number(), "1");
		onValueChange.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(country()).toHaveValue("GB");
		expect(number()).toHaveValue("2079460958");
		const form = screen.getByTestId<HTMLFormElement>("form");
		expect([...new FormData(form).entries()]).toEqual([["mobile", "+442079460958"]]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("goes back to its default country, and keeps controlled parts on reset", async () => {
		render(
			<form>
				<PhoneInput aria-label="Mobile" defaultCountry="FR" />
				<PhoneInput aria-label="Office" countryLabel="Office country" value="+34612345678" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.selectOptions(country(), "ES");
		await userEvent.type(number(), "061");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(country()).toHaveValue("FR");
		expect(number()).toHaveValue("");
		expect(screen.getByRole("combobox", { name: "Office country" })).toHaveValue("ES");
		expect(screen.getByRole("textbox", { name: "Office" })).toHaveValue("612345678");
	});
});

describe("required", () => {
	it("is not satisfied by text that gives no number", async () => {
		render(
			<PhoneInput aria-label="Mobile" defaultCountry="GB" required validationMessage="Falta" />,
		);
		await userEvent.type(number(), "0");
		const field = number();
		if (!(field instanceof HTMLInputElement)) throw new Error("no input");
		expect(field).toBeInvalid();
		expect(field.validationMessage).toBe("Falta");
		await userEvent.type(field, "20 7946 0958");
		expect(field).toBeValid();
	});
});

describe("onCountryChange", () => {
	it("reports a country picked over the one read from a preset", async () => {
		const onCountryChange = vi.fn();
		render(
			<PhoneInput
				aria-label="Mobile"
				defaultValue="+442079460958"
				onCountryChange={onCountryChange}
			/>,
		);
		await userEvent.selectOptions(country(), "US");
		expect(country()).toHaveValue("US");
		expect(onCountryChange).toHaveBeenCalledExactlyOnceWith("US");
	});

	it("stays quiet while the shown country does not change", async () => {
		const onCountryChange = vi.fn();
		render(
			<PhoneInput
				aria-label="Mobile"
				defaultValue="+442079460958"
				onCountryChange={onCountryChange}
			/>,
		);
		await userEvent.type(number(), "1");
		expect(country()).toHaveValue("GB");
		expect(onCountryChange).not.toHaveBeenCalled();
	});
});

describe("cancelled reset", () => {
	it("keeps the number", async () => {
		render(
			<form onReset={(event) => event.preventDefault()}>
				<PhoneInput aria-label="Mobile" />
				<button type="reset">Reset</button>
			</form>,
		);
		await userEvent.type(number(), "415");
		await userEvent.click(screen.getByRole("button", { name: "Reset" }));
		expect(number()).toHaveValue("415");
	});

	it("reads 00 as the start of an international number", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" onValueChange={onValueChange} />);
		await userEvent.click(number());
		await userEvent.paste("0033 6 12 34 56 78");
		expect(country()).toHaveValue("FR");
		expect(number()).toHaveValue("6 12 34 56 78");
		expect(onValueChange).toHaveBeenLastCalledWith("+33612345678");
	});

	it("reads 00 before a calling code that is not listed", async () => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" onValueChange={onValueChange} />);
		await userEvent.click(number());
		await userEvent.paste("00996 312 123456");
		expect(country()).toHaveValue("GB");
		expect(onValueChange).toHaveBeenLastCalledWith("+996312123456");
	});

	it("does not read 0011 as a US number where 00 is not the exit code", async () => {
		render(<PhoneInput aria-label="Mobile" defaultCountry="AU" />);
		await userEvent.click(number());
		await userEvent.paste("0011 44 20 7946 0958");
		expect(country()).toHaveValue("AU");
	});

	it.each(["٠٧٩٤٦", "۰۷۹۴۶", "０７９４６"])("reads %s as 07946", async (digits) => {
		const onValueChange = vi.fn();
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" onValueChange={onValueChange} />);
		await userEvent.type(number(), digits);
		expect(number()).toHaveValue("07946");
		expect(onValueChange).toHaveBeenLastCalledWith("+447946");
	});

	it("keeps the caret in place when a character is refused", async () => {
		render(<PhoneInput aria-label="Mobile" defaultCountry="GB" />);
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Mobile" });
		await userEvent.type(input, "07946123456");
		await userEvent.type(input, "x", { initialSelectionStart: 3, initialSelectionEnd: 3 });
		expect(input).toHaveValue("07946123456");
		expect(input.selectionStart).toBe(3);
	});

	it("tells a surrounding Field that its text changed", async () => {
		render(
			<Field
				validationMode="onChange"
				validate={(value) => (String(value).length < 3 ? "Too short" : null)}
			>
				<FieldLabel>Mobile</FieldLabel>
				<FieldControl asChild>
					<PhoneInput />
				</FieldControl>
				<FieldError />
			</Field>,
		);
		await userEvent.type(number(), "12");
		expect(await screen.findByRole("alert")).toHaveTextContent("Too short");
		await userEvent.type(number(), "3");
		await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
	});
});
