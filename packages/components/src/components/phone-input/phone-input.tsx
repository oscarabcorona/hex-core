"use client";

import * as React from "react";
import { toAsciiDigits } from "../../_shared/ascii-digits.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../../primitives/input/input.js";
import { InputGroup, InputGroupAddon, inputGroupInputClasses } from "../input-group/input-group.js";

/** A country the {@link PhoneInput} selector offers. */
export interface PhoneInputCountry {
	/** Unique code, normally ISO 3166-1 alpha-2, such as `"GB"`. */
	code: string;
	/** Name shown in the selector. */
	name: string;
	/** Calling code in digits, without the plus sign. */
	dialCode: string;
	/** Digit dialled before domestic numbers. It is dropped from the E.164 value. */
	trunkPrefix?: string;
}

/**
 * Default countries for {@link PhoneInput}, a short list of large markets.
 * Pass `countries` to replace or extend it. When countries share a calling
 * code, the first one listed is picked for a pasted or preset number.
 */
export const PHONE_INPUT_COUNTRIES: readonly PhoneInputCountry[] = [
	{ code: "US", name: "United States", dialCode: "1", trunkPrefix: "1" },
	{ code: "CA", name: "Canada", dialCode: "1", trunkPrefix: "1" },
	{ code: "GB", name: "United Kingdom", dialCode: "44", trunkPrefix: "0" },
	{ code: "AR", name: "Argentina", dialCode: "54", trunkPrefix: "0" },
	{ code: "AU", name: "Australia", dialCode: "61", trunkPrefix: "0" },
	{ code: "AT", name: "Austria", dialCode: "43", trunkPrefix: "0" },
	{ code: "BE", name: "Belgium", dialCode: "32", trunkPrefix: "0" },
	{ code: "BR", name: "Brazil", dialCode: "55", trunkPrefix: "0" },
	{ code: "CL", name: "Chile", dialCode: "56" },
	{ code: "CN", name: "China", dialCode: "86", trunkPrefix: "0" },
	{ code: "CO", name: "Colombia", dialCode: "57" },
	{ code: "CR", name: "Costa Rica", dialCode: "506" },
	{ code: "DK", name: "Denmark", dialCode: "45" },
	{ code: "EG", name: "Egypt", dialCode: "20", trunkPrefix: "0" },
	{ code: "SV", name: "El Salvador", dialCode: "503" },
	{ code: "FI", name: "Finland", dialCode: "358", trunkPrefix: "0" },
	{ code: "FR", name: "France", dialCode: "33", trunkPrefix: "0" },
	{ code: "DE", name: "Germany", dialCode: "49", trunkPrefix: "0" },
	{ code: "GR", name: "Greece", dialCode: "30" },
	{ code: "GT", name: "Guatemala", dialCode: "502" },
	{ code: "HN", name: "Honduras", dialCode: "504" },
	{ code: "HK", name: "Hong Kong", dialCode: "852" },
	{ code: "IN", name: "India", dialCode: "91", trunkPrefix: "0" },
	{ code: "ID", name: "Indonesia", dialCode: "62", trunkPrefix: "0" },
	{ code: "IE", name: "Ireland", dialCode: "353", trunkPrefix: "0" },
	{ code: "IL", name: "Israel", dialCode: "972", trunkPrefix: "0" },
	{ code: "IT", name: "Italy", dialCode: "39" },
	{ code: "JP", name: "Japan", dialCode: "81", trunkPrefix: "0" },
	{ code: "KE", name: "Kenya", dialCode: "254", trunkPrefix: "0" },
	{ code: "MX", name: "Mexico", dialCode: "52" },
	{ code: "NL", name: "Netherlands", dialCode: "31", trunkPrefix: "0" },
	{ code: "NZ", name: "New Zealand", dialCode: "64", trunkPrefix: "0" },
	{ code: "NG", name: "Nigeria", dialCode: "234", trunkPrefix: "0" },
	{ code: "NO", name: "Norway", dialCode: "47" },
	{ code: "PE", name: "Peru", dialCode: "51", trunkPrefix: "0" },
	{ code: "PH", name: "Philippines", dialCode: "63", trunkPrefix: "0" },
	{ code: "PL", name: "Poland", dialCode: "48" },
	{ code: "PT", name: "Portugal", dialCode: "351" },
	{ code: "SG", name: "Singapore", dialCode: "65" },
	{ code: "ZA", name: "South Africa", dialCode: "27", trunkPrefix: "0" },
	{ code: "KR", name: "South Korea", dialCode: "82", trunkPrefix: "0" },
	{ code: "ES", name: "Spain", dialCode: "34" },
	{ code: "SE", name: "Sweden", dialCode: "46", trunkPrefix: "0" },
	{ code: "CH", name: "Switzerland", dialCode: "41", trunkPrefix: "0" },
	{ code: "TR", name: "Turkey", dialCode: "90", trunkPrefix: "0" },
	{ code: "AE", name: "United Arab Emirates", dialCode: "971", trunkPrefix: "0" },
];

/** Countries where a number starting with 00 is not, or not only, dialled abroad with 00. */
const OTHER_EXIT_CODES = new Set(["AU", "BR", "CO", "HK", "ID", "JP", "KE", "KR", "NG", "SG"]);

/**
 * Read text that carries its own calling code, after a plus sign or after 00.
 * @param country - Selected country, which decides whether 00 means that.
 * @param text - Text as typed.
 * @returns The text starting with a plus sign, or undefined for a national number.
 */
function toInternational(country: PhoneInputCountry | undefined, text: string): string | undefined {
	const trimmed = text.trimStart();
	if (trimmed.startsWith("+")) return trimmed;
	if (!trimmed.startsWith("00") || OTHER_EXIT_CODES.has(country?.code ?? "")) return undefined;
	return `+${trimmed.slice(2)}`;
}

/**
 * Keep the characters a phone number is written with. Arabic-Indic, Persian and
 * full-width digits become ASCII ones.
 * @param text - Text from the input.
 * @returns The cleaned text.
 */
function cleanText(text: string): string {
	return toAsciiDigits(text).replace(/[^\d\s()+./-]/g, "");
}

/**
 * Build the E.164 text for what is in the number input.
 * @param country - Selected country.
 * @param text - Text as typed.
 * @returns `+` and digits, or an empty string when there is no number yet.
 */
function toE164(country: PhoneInputCountry | undefined, text: string): string {
	const international = toInternational(country, text);
	const digits = (international ?? text).replace(/\D/g, "");
	if (international !== undefined) return digits === "" ? "" : `+${digits}`;
	const trunk = country?.trunkPrefix;
	const national = trunk && digits.startsWith(trunk) ? digits.slice(trunk.length) : digits;
	return national === "" ? "" : `+${country?.dialCode ?? ""}${national}`;
}

/**
 * Find the country whose calling code starts an international number.
 * @param countries - Countries to look in.
 * @param international - Text starting with a plus sign.
 * @param preferred - Kept when its code also matches, since countries can share one.
 * @returns The best match, or undefined.
 */
function matchCountry(
	countries: readonly PhoneInputCountry[],
	international: string,
	preferred: PhoneInputCountry | undefined,
): PhoneInputCountry | undefined {
	const digits = international.replace(/\D/g, "");
	const matches = countries.filter((country) => digits.startsWith(country.dialCode));
	const longest = Math.max(...matches.map((country) => country.dialCode.length));
	const best = matches.filter((country) => country.dialCode.length === longest);
	return best.find((country) => country.code === preferred?.code) ?? best[0];
}

/**
 * Remove a calling code from an international number, keeping its punctuation.
 * @param text - Text starting with a plus sign.
 * @param dialCode - Calling code to remove.
 * @returns The national part.
 */
function stripDialCode(text: string, dialCode: string): string {
	let remaining = dialCode.length;
	let index = 0;
	while (index < text.length && remaining > 0) {
		if (/\d/.test(text.charAt(index))) remaining--;
		index++;
	}
	return text.slice(index).trimStart();
}

/** Props for {@link PhoneInput}. */
export interface PhoneInputProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "type" | "size"
> {
	/** Controlled number in E.164 form, such as `"+442079460958"`, or `""`. */
	value?: string;
	/** Initial number in E.164 form for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the E.164 text on every change. It is not checked to be a real number. */
	onValueChange?: (value: string) => void;
	/** Called with the text input's own change event. Use `onValueChange` for the number. */
	onChange?: React.ChangeEventHandler<HTMLInputElement>;
	/** Controlled country code. */
	country?: string;
	/** Country selected at first, when the value does not already decide it. */
	defaultCountry?: string;
	/** Called with the code when the country changes, by choice or by a pasted number. */
	onCountryChange?: (country: string) => void;
	/** Countries to offer. Defaults to {@link PHONE_INPUT_COUNTRIES}. */
	countries?: readonly PhoneInputCountry[];
	/** Accessible name of the country selector. */
	countryLabel?: string;
	/** Browser message when the field is required and the typed text holds no number yet, such as a lone `0`. */
	validationMessage?: string;
	/** Extra classes for the outer group, for example a width. */
	className?: string;
	/** Ref to the number input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * A phone number input with a country selector that produces E.164 text. A
 * pasted or autofilled international number selects its own country. It does
 * not check that a number exists or has the right length.
 * @example
 * ```tsx
 * <PhoneInput aria-label="Mobile" name="mobile" defaultCountry="GB" onValueChange={setMobile} />
 * ```
 * @returns A country select and a number input in one group.
 */
export function PhoneInput({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	country: countryProp,
	defaultCountry,
	onCountryChange,
	countries = PHONE_INPUT_COUNTRIES,
	countryLabel = "Country",
	validationMessage = "Enter a phone number.",
	required,
	name,
	form,
	disabled,
	readOnly,
	className,
	onChange,
	ref,
	...props
}: PhoneInputProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const [internalCountry, setInternalCountry] = React.useState(defaultCountry);
	const [typedText, setTypedText] = React.useState("");
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);
	const countryRef = React.useRef<HTMLSelectElement>(null);

	useFormReset(inputRef, () => {
		setInternalCountry(defaultCountry);
		if (valueProp !== undefined) return;
		setInternalValue(defaultValue);
		setTypedText("");
	});

	const value = valueProp ?? internalValue;
	const chosen =
		countries.find((item) => item.code === (countryProp ?? internalCountry)) ?? countries[0];
	// A preset value decides the country, unless the consumer controls it.
	const country =
		value === "" || countryProp !== undefined
			? chosen
			: (matchCountry(countries, value, chosen) ?? chosen);

	// Keep the text exactly as typed while it still stands for the value. When
	// the value was set from outside, show that instead.
	let text = typedText;
	if (toE164(country, typedText) !== value) {
		text =
			country && value.startsWith(`+${country.dialCode}`)
				? stripDialCode(value, country.dialCode)
				: value;
	}

	// React never marks a controlled select's option as the default one, so a
	// form reset would otherwise show the first country.
	React.useLayoutEffect(() => {
		for (const option of countryRef.current?.options ?? []) {
			option.defaultSelected = option.value === country?.code;
		}
	});

	// `required` alone is met by any text, also by text that submits nothing.
	const problem = required && value === "" && text !== "" ? validationMessage : "";
	React.useEffect(() => {
		inputRef.current?.setCustomValidity(problem);
	}, [problem]);

	const update = (nextCountry: PhoneInputCountry | undefined, nextText: string) => {
		setTypedText(nextText);
		const nextValue = toE164(nextCountry, nextText);
		if (nextValue !== value) {
			setInternalValue(nextValue);
			onValueChange?.(nextValue);
		}
		if (!nextCountry) return;
		setInternalCountry(nextCountry.code);
		// Compared with the country on screen, which a preset value may have decided.
		if (nextCountry.code !== country?.code) onCountryChange?.(nextCountry.code);
	};

	return (
		<InputGroup className={className}>
			<InputGroupAddon className="relative self-stretch border-e border-input pe-2">
				<span aria-hidden="true" className="flex items-center gap-1 text-foreground">
					{country?.code} +{country?.dialCode}
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="text-muted-foreground"
					>
						<polyline points="6 9 12 15 18 9" />
					</svg>
				</span>
				{/* The select covers the short text above, so the closed control stays
				    narrow while the browser's list shows full names. */}
				<select
					ref={countryRef}
					form={form}
					aria-label={countryLabel}
					value={country?.code}
					disabled={disabled || readOnly}
					onChange={(event) => {
						const next = countries.find((item) => item.code === event.currentTarget.value);
						// A number typed with its own calling code would keep the old one.
						update(next, toInternational(country, text) === undefined ? text : "");
					}}
					// 16px text on phones, or iOS zooms in when the list opens.
					className="peer absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0 disabled:cursor-not-allowed md:text-sm"
				>
					{countries.map((item) => (
						<option key={item.code} value={item.code}>
							{item.name} (+{item.dialCode})
						</option>
					))}
				</select>
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-0.5 rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring"
				/>
			</InputGroupAddon>
			<Input
				autoComplete="tel"
				{...props}
				ref={inputRef}
				data-input-group-control=""
				type="tel"
				form={form}
				required={required}
				disabled={disabled}
				readOnly={readOnly}
				value={text}
				onChange={(event) => {
					const input = event.currentTarget;
					const next = cleanText(input.value);
					if (next !== input.value) {
						// Written now, so React finds nothing to change and leaves the
						// caret where it is put here.
						const caret = input.selectionStart ?? input.value.length;
						const before = cleanText(input.value.slice(0, caret)).length;
						input.value = next;
						input.setSelectionRange(before, before);
					}
					onChange?.(event);
					const international = toInternational(country, next);
					const match =
						international === undefined
							? undefined
							: matchCountry(countries, international, country);
					if (match) update(match, stripDialCode(international ?? "", match.dialCode));
					else update(country, next);
				}}
				className={cn(inputGroupInputClasses, "tabular-nums")}
			/>
			{name ? (
				<input type="hidden" name={name} form={form} value={value} disabled={disabled} />
			) : null}
		</InputGroup>
	);
}
