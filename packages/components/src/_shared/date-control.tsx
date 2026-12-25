"use client";

/*
 * State, form input and segments shared by the date components. Internal: each
 * component ships its own copy, and the package exports none of it.
 */

import * as React from "react";
import { cn } from "../lib/utils.js";
import { useFormReset } from "../_shared/use-form-reset.js";

/**
 * Format a date as a local `YYYY-MM-DD` day. An empty date gives an empty string.
 * @returns The day, for form values and comparing
 * @internal
 */
export function isoDay(date: Date | null | undefined): string {
	if (!date) return "";
	const year = String(date.getFullYear()).padStart(4, "0");
	const month = String(date.getMonth() + 1).padStart(2, "0");
	return `${year}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Localized name of a date or time part, such as "month" or "minute".
 * @returns The name in the given locale
 * @internal
 */
export function dateFieldName(locale: string, field: string): string {
	return new Intl.DisplayNames(locale, { type: "dateTimeField" }).of(field) ?? field;
}

/**
 * State that follows `value` when controlled and keeps its own copy otherwise.
 * @returns The current value, its setter, and a reset to the default that
 *   reports nothing and leaves a controlled value alone
 * @internal
 */
export function useDateState<T>(
	value: T | undefined,
	defaultValue: T,
	onChange: ((value: T) => void) | undefined,
): [T, (value: T) => void, () => void] {
	const [inner, setInner] = React.useState(defaultValue);
	const update = (next: T) => {
		setInner(next);
		onChange?.(next);
	};
	return [value === undefined ? inner : value, update, () => setInner(defaultValue)];
}

interface DateFormInputProps {
	name?: string;
	form?: string;
	value: string;
	required?: boolean;
	disabled?: boolean;
	/** Custom validity message; empty when the control is valid. */
	error?: string;
	/** Moves focus to the visible control when validation focuses this input. */
	onFocusRequest: () => void;
	/** Runs when the owning form is reset. */
	onReset: () => void;
}

/**
 * Visually hidden input that gives a composed date control native form
 * submission, `required` validation and reset. A `type="hidden"` input would
 * skip validation.
 * @returns The hidden input
 * @internal
 */
export function DateFormInput({
	error = "",
	onFocusRequest,
	onReset,
	...props
}: DateFormInputProps) {
	const inputRef = React.useRef<HTMLInputElement>(null);

	React.useEffect(() => {
		inputRef.current?.setCustomValidity(error);
	}, [error]);

	useFormReset(inputRef, onReset);

	return (
		<input
			{...props}
			ref={inputRef}
			type="text"
			tabIndex={-1}
			aria-hidden="true"
			autoComplete="off"
			onChange={() => {}}
			onFocus={onFocusRequest}
			className="pointer-events-none absolute bottom-0 start-1/2 h-px w-px opacity-0"
		/>
	);
}

interface DateSegmentInputProps {
	id?: string;
	/** Accessible name of the segment. */
	label: string;
	value: number | null;
	min: number;
	max: number;
	/** Largest value typing accepts, when it is more than stepping allows. */
	typeMax?: number;
	/** Number of digits shown, padded with zeros. */
	digits: number;
	placeholder: string;
	/** Arrow key increment. */
	step?: number;
	/** Page Up / Page Down increment. */
	pageStep: number;
	/** Continue from the other end when stepping past a limit. */
	wrap?: boolean;
	/** First value used when stepping an empty segment. */
	getStart: () => number;
	/** Turns a finished two-digit entry into a whole value, such as 26 into 2026. */
	expand?: (typed: number) => number;
	/** Spoken value, when the number alone is unclear. */
	valueText?: string;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	describedBy?: string;
	/** Called with a finished typed value, or `null` when cleared. */
	onType: (value: number | null) => void;
	/** Called with a value reached by the arrow, page, Home or End keys. `onType` when omitted. */
	onStep?: (value: number) => void;
}

/**
 * Keep digits only, reading Arabic-Indic and Persian digits as Latin ones.
 * @returns The digits as Latin characters
 */
function readDigits(text: string): string {
	return text
		.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) & 0xf))
		.replace(/\D/g, "");
}

/** Focus the segment `offset` places away inside the same segment group. */
function focusSibling(input: HTMLInputElement, offset: number): void {
	const group = input.closest("[data-segment-group]");
	const segments = [...(group?.querySelectorAll<HTMLElement>("[data-segment]") ?? [])];
	segments[segments.indexOf(input) + offset]?.focus();
}

/**
 * One numeric spinbutton of a segmented date or time field. A real text input
 * underneath, so phones show a number pad. Must sit inside an element with
 * `data-segment-group`.
 * @returns The spinbutton input
 * @internal
 */
export function DateSegmentInput({
	id,
	label,
	value,
	min,
	max,
	typeMax = max,
	digits,
	placeholder,
	step = 1,
	pageStep,
	wrap = true,
	getStart,
	expand,
	valueText,
	disabled,
	readOnly,
	required,
	invalid,
	describedBy,
	onType,
	onStep = onType,
}: DateSegmentInputProps) {
	// Digits typed so far, before they form a finished value. The ref mirrors the
	// state because auto-advance blurs this input before React renders again.
	const pending = React.useRef<string | null>(null);
	const [buffer, setBuffer] = React.useState<string | null>(null);
	const updateBuffer = (next: string | null) => {
		pending.current = next;
		setBuffer(next);
	};

	// A value set by a paste, a reset or the parent replaces half-typed digits.
	React.useEffect(() => {
		pending.current = null;
		setBuffer(null);
	}, [value]);

	const commitPending = () => {
		const text = pending.current;
		updateBuffer(null);
		if (!text) return;
		const typed = expand && text.length === 2 ? expand(Number(text)) : Number(text);
		onType(typed >= min && typed <= typeMax ? typed : null);
	};

	const clear = () => {
		updateBuffer("");
		if (value !== null) onType(null);
	};

	/** Take the digits typed so far as the content of the segment. */
	const enter = (input: HTMLInputElement, digitsSoFar: string) => {
		let text = digitsSoFar;
		// The extra digit starts the segment over: "12" then "3" means 3.
		if (text.length > digits || Number(text) > typeMax) text = text.slice(-1);
		const typed = Number(text);
		if (typed >= min && (text.length === digits || typed * 10 > typeMax)) {
			updateBuffer(null);
			onType(typed);
			focusSibling(input, 1);
		} else {
			updateBuffer(text);
		}
	};

	// Typed digits join the buffer, wherever the caret is: browsers do not agree on
	// what stays selected after a click.
	const typeDigits = (input: HTMLInputElement, added: string) =>
		enter(input, (pending.current ?? "") + added);

	// Touch keyboards send no usable key, so their edits arrive here.
	const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const { target, nativeEvent } = event;
		const typed =
			nativeEvent instanceof InputEvent && nativeEvent.inputType === "insertText"
				? readDigits(nativeEvent.data ?? "")
				: "";
		const whole = readDigits(target.value);
		if (typed) typeDigits(target, typed);
		else if (whole) enter(target, whole);
		else clear();
	};

	// The last value that whole steps from `min` reach: 45, not 59, in steps of 15.
	const last = max - ((max - min) % step);
	const stepBy = (delta: number) => {
		const from = pending.current ? Number(pending.current) : value;
		updateBuffer(null);
		const next = from === null ? getStart() : from + delta;
		if (next > max) onStep(wrap ? min : max);
		else if (next < min) onStep(wrap ? last : min);
		else onStep(next);
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const input = event.currentTarget;
		const { key } = event;

		// Not prevented: Enter still submits the form.
		if (key === "Enter") return commitPending();
		if (key === "ArrowLeft" || key === "ArrowRight") {
			event.preventDefault();
			const rtl = getComputedStyle(input).direction === "rtl";
			focusSibling(input, (key === "ArrowLeft") === rtl ? 1 : -1);
			return;
		}
		if ("/.-: ".includes(key)) {
			event.preventDefault();
			if (input.value !== "") focusSibling(input, 1);
			return;
		}
		if (readOnly) return;
		const digit = key.length === 1 ? readDigits(key) : "";
		if (digit) typeDigits(input, digit);
		else if (key === "ArrowUp") stepBy(step);
		else if (key === "ArrowDown") stepBy(-step);
		else if (key === "PageUp") stepBy(pageStep);
		else if (key === "PageDown") stepBy(-pageStep);
		else if (key === "Home" || key === "End") {
			updateBuffer(null);
			onStep(key === "Home" ? min : last);
		} else if (key === "Backspace" || key === "Delete") {
			if (input.value === "") {
				if (key === "Backspace") focusSibling(input, -1);
			} else clear();
		} else return;
		event.preventDefault();
	};

	return (
		<input
			id={id}
			data-segment=""
			type="text"
			role="spinbutton"
			inputMode="numeric"
			autoComplete="off"
			spellCheck={false}
			enterKeyHint="next"
			aria-label={label}
			aria-valuemin={min}
			aria-valuemax={max}
			aria-valuenow={value ?? undefined}
			aria-valuetext={value === null ? undefined : valueText}
			aria-required={required || undefined}
			aria-readonly={readOnly || undefined}
			aria-invalid={invalid || undefined}
			aria-describedby={describedBy}
			disabled={disabled}
			readOnly={readOnly}
			placeholder={placeholder}
			value={buffer ?? (value === null ? "" : String(value).padStart(digits, "0"))}
			onChange={handleChange}
			onKeyDown={handleKeyDown}
			onFocus={(event) => event.currentTarget.select()}
			// Browsers place a caret on a click and so drop the selection; do both by hand.
			onMouseDown={(event) => {
				event.preventDefault();
				// A half-typed number ends here, so the next digit starts a new one.
				commitPending();
				event.currentTarget.focus();
				event.currentTarget.select();
			}}
			onBlur={commitPending}
			style={{ width: `calc(${digits}ch + 0.75rem)` }}
			className={cn(
				"h-7 rounded-sm bg-transparent p-0 text-center tabular-nums focus:outline-hidden",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"placeholder:text-muted-foreground hover:bg-accent hover:text-accent-foreground",
				"focus:bg-primary focus:text-primary-foreground focus:placeholder:text-primary-foreground",
				"disabled:cursor-not-allowed",
			)}
		/>
	);
}
