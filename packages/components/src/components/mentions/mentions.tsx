"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Textarea } from "../../primitives/textarea/textarea.js";
import { Popover, PopoverAnchor, PopoverContent } from "../popover/popover.js";

/** Someone or something that can be mentioned. */
export interface MentionOption {
	/** Stable id, reported in the mention list. */
	value: string;
	/** Text written after the trigger. Should be unique among the options. */
	label: string;
	/** Secondary text in the suggestion, such as a role. */
	description?: string;
	/** Decorative picture or icon in the suggestion. */
	icon?: React.ReactNode;
	/** Show the option but do not let it be picked. */
	disabled?: boolean;
}

/** A mention found in the text. */
export interface MentionMatch {
	/** The option's `value`. */
	value: string;
	/** The option's `label`. */
	label: string;
	/** Index of the trigger in the text. */
	start: number;
	/** Index after the last character of the mention. */
	end: number;
}

/** Props for {@link Mentions}. Other props go to the textarea. */
export interface MentionsProps
	extends Omit<
		React.TextareaHTMLAttributes<HTMLTextAreaElement>,
		"value" | "defaultValue" | "onChange" | "children"
	> {
	/** Forwarded ref onto the textarea. Needs React 19. */
	ref?: React.Ref<HTMLTextAreaElement>;
	/** What can be mentioned. Filtered by the text typed after the trigger. */
	options: MentionOption[];
	/** Controlled text. */
	value?: string;
	/** Text on first render when uncontrolled. */
	defaultValue?: string;
	/** Called with the new text and every mention in it, in order. */
	onValueChange?: (value: string, mentions: MentionMatch[]) => void;
	/** Text that opens the suggestions. Default `"@"`. */
	trigger?: string;
	/** Called with the text after the trigger, to load matching options, or `null` when the user is not typing a mention. */
	onQueryChange?: (query: string | null) => void;
	/** Accessible name of the suggestion list. Default `"Suggestions"`. */
	suggestionsLabel?: string;
	/** Announced when the number of suggestions changes. */
	formatCount?: (count: number) => string;
}

/** Characters that may come right before a trigger, so that `me@example.com` is not one. */
const BEFORE_TRIGGER = /[\s([{"'“‘]/;
/** A letter or digit, which would make a mention part of a longer word. */
const WORD_CHARACTER = /[\p{L}\p{N}_]/u;

/**
 * Whether a trigger at this index starts a word.
 * @returns True when the index is at the start of a word
 */
function startsWord(text: string, index: number): boolean {
	return index === 0 || BEFORE_TRIGGER.test(text.charAt(index - 1));
}

/**
 * Find every mention in a text.
 * @param text - The text to read
 * @param options - Options whose labels count as mentions
 * @param trigger - Text that comes before a label
 * @returns The mentions in reading order, with their positions
 * @example
 * ```ts
 * parseMentions("Ask @Ada", [{ value: "u1", label: "Ada" }]);
 * // [{ value: "u1", label: "Ada", start: 4, end: 8 }]
 * ```
 */
export function parseMentions(
	text: string,
	options: Iterable<MentionOption>,
	trigger = "@",
): MentionMatch[] {
	// Longest first, so "@Ada Lovelace" is not read as "@Ada".
	const candidates = [...options]
		.filter((option) => option.label !== "")
		.sort((a, b) => b.label.length - a.label.length);
	const mentions: MentionMatch[] = [];
	if (trigger === "") return mentions;
	let start = text.indexOf(trigger);
	while (start !== -1) {
		const from = start + trigger.length;
		const match = startsWord(text, start)
			? candidates.find(
					({ label }) =>
						text.startsWith(label, from) && !WORD_CHARACTER.test(text.charAt(from + label.length)),
				)
			: undefined;
		const end = match ? from + match.label.length : from;
		if (match) mentions.push({ value: match.value, label: match.label, start, end });
		start = text.indexOf(trigger, end);
	}
	return mentions;
}

/** The mention being typed: where its trigger is, and the text after it. */
interface MentionQuery {
	start: number;
	text: string;
}

/**
 * Find the mention being typed just before the caret.
 * @returns The query, or `null` when the caret is not in one
 */
function queryAt(text: string, caret: number, trigger: string): MentionQuery | null {
	if (trigger === "" || caret < trigger.length) return null;
	const start = text.lastIndexOf(trigger, caret - trigger.length);
	if (start === -1 || !startsWord(text, start)) return null;
	const query = text.slice(start + trigger.length, caret);
	// Spaces are allowed inside, for full names, but not right after the trigger.
	return /^\s|[\r\n]/.test(query) ? null : { start, text: query };
}

/** A picked mention as it was written, trigger included. */
interface InsertedMention {
	start: number;
	text: string;
}

/**
 * Follow picked mentions through an edit. One that the edit touched is dropped.
 * @returns The mentions that are still whole, at their new positions
 */
function moveInserted(
	mentions: InsertedMention[],
	before: string,
	after: string,
): InsertedMention[] {
	const shorter = Math.min(before.length, after.length);
	let prefix = 0;
	while (prefix < shorter && before[prefix] === after[prefix]) prefix++;
	let suffix = 0;
	while (suffix < shorter - prefix && before.at(-1 - suffix) === after.at(-1 - suffix)) suffix++;
	return mentions.flatMap((mention) => {
		if (mention.start + mention.text.length <= prefix) return [mention];
		if (mention.start < before.length - suffix) return [];
		return [{ ...mention, start: mention.start + after.length - before.length }];
	});
}

/**
 * Whether the caret is past a picked mention that still stands as its own word.
 * @returns False when the mention changed or a letter was added to it
 */
function isAfterMention(text: string, mention: InsertedMention, caret: number): boolean {
	const end = mention.start + mention.text.length;
	return (
		caret > end && text.startsWith(mention.text, mention.start) && !WORD_CHARACTER.test(text.charAt(end))
	);
}

/** Styles that change where a character lands, copied to the measuring copy. */
const MIRRORED_STYLES = [
	"box-sizing",
	"border-top-width",
	"border-right-width",
	"border-bottom-width",
	"border-left-width",
	"padding-top",
	"padding-right",
	"padding-bottom",
	"padding-left",
	"direction",
	"font-family",
	"font-size",
	"font-style",
	"font-weight",
	"font-stretch",
	"font-variant",
	"letter-spacing",
	"line-height",
	"tab-size",
	"text-align",
	"text-indent",
	"text-transform",
	"word-spacing",
];

/**
 * Where a character sits inside a textarea. A textarea does not expose this,
 * so the text before it is laid out in a hidden copy and measured there.
 * @returns Offset of the line below the character, from the textarea's corner
 */
function measureCharacter(textarea: HTMLTextAreaElement, index: number): { left: number; top: number } {
	const style = getComputedStyle(textarea);
	const mirror = document.createElement("div");
	for (const property of MIRRORED_STYLES) {
		mirror.style.setProperty(property, style.getPropertyValue(property));
	}
	mirror.style.position = "absolute";
	mirror.style.visibility = "hidden";
	mirror.style.top = "0";
	mirror.style.left = "0";
	mirror.style.borderStyle = "solid";
	mirror.style.whiteSpace = "pre-wrap";
	mirror.style.overflowWrap = "break-word";
	// Leave out the scrollbar, which narrows the lines of the real textarea.
	const borders = textarea.offsetWidth - textarea.clientWidth;
	const sideBorders =
		(Number.parseFloat(style.borderLeftWidth) || 0) + (Number.parseFloat(style.borderRightWidth) || 0);
	mirror.style.width = `${textarea.offsetWidth - Math.max(0, borders - sideBorders)}px`;
	mirror.textContent = textarea.value.slice(0, index);
	const marker = document.createElement("span");
	marker.textContent = textarea.value.slice(index) || ".";
	mirror.append(marker);
	document.body.append(mirror);
	// The first line box only: the marker can wrap over several lines.
	const box = marker.getClientRects()[0];
	const frame = mirror.getBoundingClientRect();
	const position = box
		? {
				left: (style.direction === "rtl" ? box.right : box.left) - frame.left - textarea.scrollLeft,
				top: box.bottom - frame.top - textarea.scrollTop,
			}
		: { left: 0, top: textarea.offsetHeight };
	mirror.remove();
	return position;
}

/**
 * Replace part of a textarea the way typing does, so the browser can undo it.
 * Setting `value` instead would wipe the undo history. Fires an input event.
 */
function replaceText(textarea: HTMLTextAreaElement, start: number, end: number, text: string): void {
	textarea.focus({ preventScroll: true });
	textarea.setSelectionRange(start, end);
	// Deprecated, but still the only way to write into the undo history.
	if (typeof document.execCommand === "function" && document.execCommand("insertText", false, text)) {
		return;
	}
	textarea.setRangeText(text, start, end, "end");
	textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Default announcement for the number of suggestions.
 * @returns The count in words
 */
function defaultFormatCount(count: number): string {
	return count === 1 ? "1 suggestion" : `${count} suggestions`;
}

/**
 * A textarea that suggests people, issues or anything else to mention while
 * the user types after a trigger such as `@`. Reports the plain text and the
 * list of mentions found in it.
 * @example
 * ```tsx
 * <Mentions
 *   aria-label="Comment"
 *   options={[{ value: "u1", label: "Ada Lovelace" }]}
 *   onValueChange={(text, mentions) => save(text, mentions)}
 * />
 * ```
 * @returns A textarea with a suggestion list beside the caret.
 */
export function Mentions({
	ref,
	options,
	value: valueProp,
	defaultValue = "",
	onValueChange,
	trigger = "@",
	onQueryChange,
	suggestionsLabel = "Suggestions",
	formatCount = defaultFormatCount,
	readOnly = false,
	disabled = false,
	className,
	onKeyDown,
	onSelect,
	onBlur,
	...props
}: MentionsProps) {
	const listId = React.useId();
	const [innerValue, setInnerValue] = React.useState(defaultValue);
	const [query, setQuery] = React.useState<MentionQuery | null>(null);
	/** Trigger index the user closed the suggestions for, so they stay closed. */
	const [dismissedAt, setDismissedAt] = React.useState<number | null>(null);
	const [activeValue, setActiveValue] = React.useState<string | null>(null);
	const [anchor, setAnchor] = React.useState({ left: 0, top: 0 });
	const textareaRef = React.useRef<HTMLTextAreaElement>(null);
	React.useImperativeHandle<HTMLTextAreaElement | null, HTMLTextAreaElement | null>(
		ref,
		() => textareaRef.current,
		[],
	);
	/** Mentions the user picked, so text typed after one is not read as part of it. */
	const insertedRef = React.useRef<InsertedMention[]>([]);
	/** True while a pick writes to the textarea, which fires a change event. */
	const isPickingRef = React.useRef(false);
	/** Picked options, so mentions survive when `options` is a changing search result. */
	const pickedRef = React.useRef(new Map<string, MentionOption>());
	const value = valueProp ?? innerValue;

	const needle = query?.text.toLowerCase() ?? "";
	const matches = query
		? options.filter((option) => option.label.toLowerCase().includes(needle))
		: [];
	const open =
		query !== null && query.start !== dismissedAt && matches.length > 0 && !disabled && !readOnly;
	const enabled = matches.filter((option) => !option.disabled);
	const active = enabled.find((option) => option.value === activeValue) ?? enabled[0];
	const optionId = (option: MentionOption) => `${listId}-${matches.indexOf(option)}`;
	const queryStart = query?.start;

	React.useLayoutEffect(() => {
		const textarea = textareaRef.current;
		if (textarea && queryStart !== undefined) setAnchor(measureCharacter(textarea, queryStart));
	}, [queryStart]);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(textareaRef, () => {
		insertedRef.current = [];
		setInnerValue(defaultValue);
		setQuery(null);
		setDismissedAt(null);
	});

	const activeId = open && active ? optionId(active) : undefined;
	React.useEffect(() => {
		if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
	}, [activeId]);

	const updateQuery = (next: MentionQuery | null) => {
		if (next?.start === query?.start && next?.text === query?.text) return;
		setQuery(next);
		setActiveValue(null);
		if (next?.start !== dismissedAt) setDismissedAt(null);
		onQueryChange?.(next?.text ?? null);
	};

	const change = (text: string) => {
		insertedRef.current = moveInserted(insertedRef.current, value, text);
		setInnerValue(text);
		const known = new Map([...pickedRef.current, ...options.map((option) => [option.value, option] as const)]);
		onValueChange?.(text, parseMentions(text, known.values(), trigger));
	};

	const pick = (option: MentionOption) => {
		const textarea = textareaRef.current;
		if (!textarea || !query || option.disabled) return;
		pickedRef.current.set(option.value, option);
		const end = query.start + trigger.length + query.text.length;
		const text = `${trigger}${option.label}`;
		// Not a line break: the caret goes after the gap and has to stay on this line.
		const gap = /^[^\S\r\n]/.test(value.slice(end)) ? "" : " ";
		updateQuery(null);
		isPickingRef.current = true;
		replaceText(textarea, query.start, end, text + gap);
		isPickingRef.current = false;
		const caret = query.start + text.length + 1;
		textarea.setSelectionRange(caret, caret);
		insertedRef.current = [
			...insertedRef.current.filter((mention) => mention.start !== query.start),
			{ start: query.start, text },
		];
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
		onKeyDown?.(event);
		// While an input method is composing, these keys belong to it.
		// Safari ends the composition before its last key, which then only has code 229.
		const isComposing = event.nativeEvent.isComposing || event.keyCode === 229;
		if (event.defaultPrevented || !open || !active || isComposing) return;
		const index = enabled.indexOf(active);
		switch (event.key) {
			case "ArrowDown":
				setActiveValue(enabled[(index + 1) % enabled.length]?.value ?? null);
				break;
			case "ArrowUp":
				setActiveValue(enabled.at(index - 1)?.value ?? null);
				break;
			case "Enter":
			case "Tab":
				if (event.shiftKey) return;
				pick(active);
				break;
			default:
				return;
		}
		event.preventDefault();
	};

	const readQuery = (textarea: HTMLTextAreaElement) => {
		const { selectionStart, selectionEnd } = textarea;
		// A selected range is not a caret, so it is not typing a mention.
		const found =
			selectionStart === selectionEnd ? queryAt(textarea.value, selectionStart, trigger) : null;
		const isPicked = insertedRef.current.some(
			(mention) =>
				mention.start === found?.start && isAfterMention(textarea.value, mention, selectionStart),
		);
		updateQuery(isPicked ? null : found);
	};

	return (
		<Popover
			open={open}
			// Escape and presses outside close the list until another trigger is typed.
			onOpenChange={(next) => {
				if (!next) setDismissedAt(query?.start ?? null);
			}}
		>
			<div className="relative w-full">
				<PopoverAnchor asChild>
					<span
						aria-hidden="true"
						className="pointer-events-none absolute size-0"
						style={{ left: anchor.left, top: anchor.top }}
					/>
				</PopoverAnchor>
				<Textarea
					ref={textareaRef}
					value={value}
					disabled={disabled}
					readOnly={readOnly}
					aria-autocomplete="list"
					aria-haspopup="listbox"
					aria-controls={open ? listId : undefined}
					aria-activedescendant={activeId}
					className={cn("aria-[invalid=true]:border-destructive", className)}
					onChange={(event) => {
						change(event.target.value);
						if (!isPickingRef.current) readQuery(event.target);
					}}
					onSelect={(event) => {
						onSelect?.(event);
						if (!isPickingRef.current) readQuery(event.currentTarget);
					}}
					onKeyDown={handleKeyDown}
					onBlur={(event) => {
						onBlur?.(event);
						updateQuery(null);
					}}
					{...props}
				/>
				<span aria-live="polite" className="sr-only">
					{open ? formatCount(matches.length) : ""}
				</span>
			</div>
			<PopoverContent
				// Positioned once per trigger, so a new trigger mounts a new list.
				key={queryStart}
				id={listId}
				role="listbox"
				aria-label={suggestionsLabel}
				align="start"
				className="max-h-60 w-64 overflow-y-auto p-[var(--space-1,0.25rem)]"
				// Focus stays in the textarea the whole time.
				onOpenAutoFocus={(event) => event.preventDefault()}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onMouseDown={(event) => event.preventDefault()}
			>
				{matches.map((option) => (
					<div
						key={option.value}
						id={optionId(option)}
						role="option"
						aria-selected={option === active}
						aria-disabled={option.disabled || undefined}
						onPointerMove={() => {
							if (!option.disabled && option !== active) setActiveValue(option.value);
						}}
						onClick={() => pick(option)}
						className={cn(
							"flex min-h-8 cursor-pointer select-none items-center gap-[var(--gap-sm,0.5rem)] rounded-sm px-[var(--space-2,0.5rem)] py-1.5 text-sm",
							"transition-colors duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
							option === active &&
								"bg-accent text-accent-foreground forced-colors:[outline:2px_solid_CanvasText] forced-colors:-outline-offset-2",
							option.disabled && "cursor-not-allowed opacity-50",
						)}
					>
						{option.icon ? (
							<span aria-hidden="true" className="inline-flex shrink-0 [&_svg]:size-5">
								{option.icon}
							</span>
						) : null}
						<span className="grid min-w-0">
							<span className="truncate font-medium">{option.label}</span>
							{option.description ? (
								<span className="truncate text-xs text-muted-foreground">{option.description}</span>
							) : null}
						</span>
					</div>
				))}
			</PopoverContent>
		</Popover>
	);
}
