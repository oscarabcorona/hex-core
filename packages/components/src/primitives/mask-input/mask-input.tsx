"use client";

import * as React from "react";
import { toAsciiDigits } from "../../_shared/ascii-digits.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../input/input.js";

type MaskPosition = { literal: string } | { accepts: RegExp };

const MASK_TOKENS = new Map([
	["9", /[0-9]/],
	["a", /[A-Za-z]/],
	["*", /[A-Za-z0-9]/],
]);

/**
 * Turn a mask into one entry per displayed character.
 * @param mask - Pattern where `9`, `a` and `*` are slots and `\` escapes.
 * @returns The literal or accepted character class at each position.
 */
function parseMask(mask: string): MaskPosition[] {
	const positions: MaskPosition[] = [];
	let escaped = false;
	for (const char of mask) {
		if (char === "\\" && !escaped) {
			escaped = true;
			continue;
		}
		const accepts = escaped ? undefined : MASK_TOKENS.get(char);
		positions.push(accepts ? { accepts } : { literal: char });
		escaped = false;
	}
	return positions;
}

/**
 * Lay raw characters into the slots, dropping any that do not fit. Literals are
 * added only once a character follows them, or at the end of a complete value,
 * so Backspace never lands on punctuation the user did not type.
 * @param positions - Parsed mask.
 * @param chars - Unformatted characters, in order.
 * @returns The displayed text, the kept characters, and whether every slot is filled.
 */
function fitMask(positions: MaskPosition[], chars: string) {
	const queue = Array.from(chars);
	let formatted = "";
	let raw = "";
	let pendingLiterals = "";
	for (const position of positions) {
		if ("literal" in position) {
			pendingLiterals += position.literal;
			continue;
		}
		let next = queue.shift();
		while (next !== undefined && !position.accepts.test(next)) next = queue.shift();
		if (next === undefined) return { formatted, raw, complete: false };
		formatted += pendingLiterals + next;
		raw += next;
		pendingLiterals = "";
	}
	return { formatted: formatted + pendingLiterals, raw, complete: raw !== "" };
}

/**
 * Lay out a value from outside. It should be raw, but form libraries hand back
 * the text they read from the input, where a literal digit would fill a slot.
 * @param positions - Parsed mask.
 * @param value - Raw text, or text already formatted by this mask.
 * @returns The same as {@link fitMask}.
 */
function fitValue(positions: MaskPosition[], value: string) {
	const asRaw = fitMask(positions, value);
	if (asRaw.raw === value) return asRaw;
	const asFormatted = fitMask(positions, readInserted(positions, 0, value).accepted);
	return asFormatted.formatted === value ? asFormatted : asRaw;
}

/**
 * Count the slots before a display position, which is also the index into the
 * raw text because slots fill from the start.
 * @param positions - Parsed mask.
 * @param end - Position in the displayed text.
 * @returns Number of raw characters shown before `end`.
 */
function countSlots(positions: MaskPosition[], end: number): number {
	return positions.slice(0, end).filter((position) => "accepts" in position).length;
}

/**
 * Read the characters a user inserted at a display position. Text that repeats
 * the mask's own literals, such as a pasted "+1 (415)", is recognised so a
 * literal digit is not mistaken for input.
 * @param positions - Parsed mask.
 * @param start - Display position where the text was inserted.
 * @param text - The inserted text.
 * @returns The characters that belong in slots, and whether any were lost: a
 *   character some slot takes, but that found no place.
 */
function readInserted(positions: MaskPosition[], start: number, text: string) {
	let index = start;
	let accepted = "";
	let lost = false;
	for (const char of text) {
		const current = positions[index];
		if (current && "literal" in current && current.literal === char) {
			index++;
			continue;
		}
		let slot = index;
		let position = positions[slot];
		while (position && "literal" in position) {
			slot++;
			position = positions[slot];
		}
		if (position?.accepts.test(char)) {
			accepted += char;
			index = slot + 1;
		} else if (positions.some((item) => "accepts" in item && item.accepts.test(char))) {
			lost = true;
		}
	}
	return { accepted, lost };
}

/**
 * Work out the new raw text and caret from what the browser did to the input.
 * @param positions - Parsed mask.
 * @param previous - Text and raw value before the edit.
 * @param previous.formatted - Displayed text before the edit.
 * @param previous.raw - Unformatted text before the edit.
 * @param edited - Input text after the edit.
 * @param caret - Caret position after the edit.
 * @param forward - Whether the edit was a forward delete.
 * @returns The new raw text, and how many of its characters sit before the caret.
 */
function applyEdit(
	positions: MaskPosition[],
	previous: { formatted: string; raw: string },
	edited: string,
	caret: number,
	forward: boolean,
) {
	const suffix = edited.slice(caret);
	// Autofill can replace the whole text, in which case nothing is kept.
	const keepsSuffix = previous.formatted.endsWith(suffix);
	const end = previous.formatted.length - (keepsSuffix ? suffix.length : 0);
	const insertEnd = keepsSuffix ? caret : edited.length;
	let start = 0;
	while (start < Math.min(insertEnd, end) && previous.formatted[start] === edited[start]) {
		start++;
	}

	let rawStart = countSlots(positions, start);
	let rawEnd = countSlots(positions, end);
	const text = edited.slice(start, insertEnd);
	const { accepted, lost } = readInserted(positions, start, text);
	// Deleting only punctuation removes the character next to it instead;
	// otherwise the punctuation would come straight back and the key would do nothing.
	if (insertEnd === start && end > start && rawStart === rawEnd) {
		if (forward) rawEnd++;
		else rawStart = Math.max(0, rawStart - 1);
	}
	const kept = previous.raw.slice(0, rawStart) + accepted;
	const rawCaret = kept.length;
	const raw = kept + previous.raw.slice(rawEnd);
	const fits = fitMask(positions, raw).raw === raw;
	// A paste that does not fit whole would leave a wrong value, such as a phone
	// number shifted by its country code. Refuse it and keep what was there.
	if (text.length > 1 && (lost || !fits)) return { raw: previous.raw, rawCaret: rawEnd };
	// Closing the gap can push a digit onto a letter's slot, which would drop it
	// and all that follows. Then the removed characters stay, ready to type over.
	if (rawEnd > rawCaret && !fits) {
		return { raw: kept + previous.raw.slice(rawCaret), rawCaret };
	}
	return { raw, rawCaret };
}

/**
 * Find where the caret goes so that `rawCaret` characters are before it.
 * @param positions - Parsed mask.
 * @param rawCaret - Raw characters before the caret.
 * @param length - Length of the displayed text.
 * @returns A position in the displayed text.
 */
function toDisplayCaret(positions: MaskPosition[], rawCaret: number, length: number): number {
	let seen = 0;
	for (let index = 0; index < length; index++) {
		const position = positions[index];
		if (!position || "literal" in position) continue;
		if (rawCaret === 0) return index;
		seen++;
		if (seen === rawCaret) return index + 1;
	}
	return length;
}

/** What {@link MaskInput} reports next to the raw value. */
export interface MaskInputDetails {
	/** The text as displayed, literals included. */
	formattedValue: string;
	/** Whether every slot of the mask is filled. */
	complete: boolean;
}

/** Props for {@link MaskInput}. */
export interface MaskInputProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "maxLength" | "size"
> {
	/**
	 * The pattern. `9` is a digit, `a` a letter and `*` either one; anything
	 * else is shown as is. Put a backslash before a token to show it literally.
	 */
	mask: string;
	/** Controlled raw value, without the mask's punctuation. */
	value?: string;
	/** Initial raw value for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the raw value and the formatted details on every change. */
	onValueChange?: (value: string, details: MaskInputDetails) => void;
	/** Which text a form submits under `name`. */
	submitValue?: "raw" | "formatted";
	/** Ref to the visible input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * A text input that formats as you type against a fixed pattern. The caret
 * stays next to the character you edited when typing, deleting or pasting in
 * the middle of the text. Pasted text that does not fit whole is refused and the
 * text stays as it was: the mask cannot tell a country code from a number.
 * @example
 * ```tsx
 * <MaskInput mask="99/99/9999" aria-label="Expiry date" onValueChange={(raw) => setDate(raw)} />
 * ```
 * @returns A masked text input, plus a hidden input when the raw value is submitted.
 */
export function MaskInput({
	mask,
	value,
	defaultValue = "",
	onValueChange,
	submitValue = "raw",
	name,
	form,
	disabled,
	className,
	onChange,
	ref,
	...props
}: MaskInputProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);

	useFormReset(inputRef, () => setInternalValue(defaultValue));

	const positions = parseMask(mask);
	const current = fitValue(positions, value ?? internalValue);
	const digitsOnly = positions.every(
		(position) => "literal" in position || position.accepts === MASK_TOKENS.get("9"),
	);
	const submitsRaw = submitValue === "raw";

	return (
		<>
			<Input
				autoComplete="off"
				inputMode={digitsOnly ? "numeric" : "text"}
				{...props}
				ref={inputRef}
				name={submitsRaw ? undefined : name}
				form={form}
				disabled={disabled}
				value={current.formatted}
				onChange={(event) => {
					const input = event.currentTarget;
					const { nativeEvent } = event;
					const edit = applyEdit(
						positions,
						current,
						toAsciiDigits(input.value),
						input.selectionStart ?? input.value.length,
						"inputType" in nativeEvent && nativeEvent.inputType === "deleteContentForward",
					);
					const next = fitMask(positions, edit.raw);
					// Write the text now, so React finds nothing to change and leaves
					// the caret where it is put here.
					input.value = next.formatted;
					const caret = toDisplayCaret(positions, edit.rawCaret, next.formatted.length);
					input.setSelectionRange(caret, caret);
					onChange?.(event);
					if (next.raw === current.raw) return;
					setInternalValue(next.raw);
					onValueChange?.(next.raw, {
						formattedValue: next.formatted,
						complete: next.complete,
					});
				}}
				className={cn(
					"tabular-nums aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
					className,
				)}
			/>
			{submitsRaw && name ? (
				<input type="hidden" name={name} form={form} value={current.raw} disabled={disabled} />
			) : null}
		</>
	);
}
