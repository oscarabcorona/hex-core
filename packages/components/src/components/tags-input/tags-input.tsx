"use client";

import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Tag, type TagProps } from "../../primitives/tag/tag.js";

/** Why a tag was refused. */
export type TagsInputRejectReason = "duplicate" | "limit" | "invalid";

/** Every text {@link TagsInput} writes or announces, for translation. */
export interface TagsInputLabels {
	/** Accessible name of the list of tags. */
	list: string;
	/** Accessible name of a tag's remove button. */
	remove: (tag: string) => string;
	/** Announced after tags are added. */
	added: (tags: string[]) => string;
	/** Announced after a tag is removed. */
	removed: (tag: string) => string;
	/** Shown when the tag is already in the list. */
	duplicate: (tag: string) => string;
	/** Shown when the list is full. */
	limit: (max: number) => string;
	/** Shown when `validate` returns `false`. */
	invalid: (tag: string) => string;
	/** Browser message when a tag is required and the typed text is not one yet. */
	required: string;
}

const DEFAULT_LABELS: TagsInputLabels = {
	list: "Tags",
	remove: (tag) => `Remove ${tag}`,
	added: (tags) => `${tags.join(", ")} added`,
	removed: (tag) => `${tag} removed`,
	duplicate: (tag) => `${tag} is already in the list`,
	limit: (max) => `You can add up to ${max}`,
	invalid: (tag) => `${tag} is not valid`,
	required: "Add at least one tag",
};

const DEFAULT_DELIMITERS = [","];

/** Props for {@link TagsInput}. Other props go to the text input. */
export interface TagsInputProps
	extends Omit<
		React.InputHTMLAttributes<HTMLInputElement>,
		"value" | "defaultValue" | "onChange" | "type" | "children" | "max"
	> {
	/** Forwarded ref onto the text input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
	/** Controlled list of tags. */
	value?: string[];
	/** Tags on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new list when tags are added or removed. */
	onValueChange?: (value: string[]) => void;
	/** Characters that add a tag when typed, and split pasted text. Enter and pasted line breaks always do. Default `[","]`. */
	delimiters?: string[];
	/** Largest number of tags. */
	maxTags?: number;
	/** Accept a tag that is already in the list. Without it, duplicates are refused, ignoring case. */
	allowDuplicates?: boolean;
	/** Check a tag before it is added. Return `true` to accept, `false` to refuse, or a message to refuse and show it. */
	validate?: (tag: string, tags: string[]) => boolean | string;
	/** Called when a tag is refused, with the reason. */
	onReject?: (tag: string, reason: TagsInputRejectReason) => void;
	/** Add the unfinished text as a tag when the input loses focus. Default `true`. */
	addOnBlur?: boolean;
	/** Look of each tag. Default `"secondary"`. */
	tagVariant?: TagProps["variant"];
	/** Replacement texts, for translation. */
	labels?: Partial<TagsInputLabels>;
	/** Additional class names on the outer box. */
	className?: string;
}

/**
 * Split text on any delimiter or line break, dropping blanks.
 * @param text - The text to split
 * @param delimiters - Delimiter strings
 * @returns Trimmed, non-empty parts
 */
function splitTags(text: string, delimiters: string[]): string[] {
	let parts = text.split(/[\r\n]+/);
	for (const delimiter of delimiters) {
		if (delimiter) parts = parts.flatMap((part) => part.split(delimiter));
	}
	return parts.map((part) => part.trim()).filter((part) => part.length > 0);
}

/**
 * A text input that turns free text into removable tags. Enter, a comma or a
 * paste adds; Backspace in the empty input removes the last one; the arrow
 * keys move between tags.
 * @example
 * ```tsx
 * <TagsInput aria-label="Topics" defaultValue={["react"]} maxTags={5} />
 * ```
 * @returns A box holding the tags and a text input.
 */
export function TagsInput({
	ref,
	value: valueProp,
	defaultValue,
	onValueChange,
	delimiters = DEFAULT_DELIMITERS,
	maxTags,
	allowDuplicates = false,
	validate,
	onReject,
	addOnBlur = true,
	tagVariant = "secondary",
	labels: labelsProp,
	name,
	form,
	disabled = false,
	readOnly = false,
	required = false,
	placeholder,
	className,
	onKeyDown,
	onPaste,
	onBlur,
	onCompositionStart,
	onCompositionEnd,
	"aria-invalid": ariaInvalid,
	"aria-describedby": ariaDescribedBy,
	...props
}: TagsInputProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const [innerValue, setInnerValue] = React.useState<string[]>(defaultValue ?? []);
	const [draft, setDraft] = React.useState("");
	const [error, setError] = React.useState<string | null>(null);
	const [announcement, setAnnouncement] = React.useState("");
	const tags = valueProp ?? innerValue;
	const boxRef = React.useRef<HTMLDivElement>(null);
	const errorId = React.useId();
	const locked = disabled || readOnly;
	/** Stop to focus once the current removal has rendered. */
	const pendingFocusRef = React.useRef<number | null>(null);

	/** Text from before an input method started composing, or `null` when none is. */
	const composedFromRef = React.useRef<string | null>(null);
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(inputRef, () => {
		pendingFocusRef.current = null;
		composedFromRef.current = null;
		setInnerValue(defaultValue ?? []);
		setDraft("");
		setError(null);
		setAnnouncement("");
	});

	// `required` alone is met by text that is not a tag yet, or that was refused.
	const problem = required && tags.length === 0 && draft !== "" ? (error ?? labels.required) : "";
	React.useEffect(() => {
		inputRef.current?.setCustomValidity(problem);
	}, [problem]);

	/**
	 * Every focus stop in order: one button per tag, then the text input.
	 * @returns The focusable elements, tags first
	 */
	const getStops = () => [
		...(boxRef.current?.querySelectorAll<HTMLElement>("[data-tag-remove], [data-tag-draft]") ?? []),
	];

	// The focused button may be the one that unmounts, so focus moves after the commit.
	React.useLayoutEffect(() => {
		if (pendingFocusRef.current === null) return;
		const stops = getStops();
		(stops[pendingFocusRef.current] ?? stops.at(-1))?.focus();
		pendingFocusRef.current = null;
	});

	const commit = (next: string[], message: string) => {
		setInnerValue(next);
		setAnnouncement(message);
		onValueChange?.(next);
	};

	/**
	 * Add what passes the checks, and return what does not.
	 * @returns The refused tags
	 */
	const addTags = (candidates: string[]): string[] => {
		const next = [...tags];
		const added: string[] = [];
		const refused: string[] = [];
		let message: string | null = null;
		const refuse = (tag: string, reason: TagsInputRejectReason, text: string) => {
			refused.push(tag);
			message ??= text;
			onReject?.(tag, reason);
		};
		for (const tag of candidates) {
			const key = tag.toLowerCase();
			if (!allowDuplicates && next.some((existing) => existing.toLowerCase() === key)) {
				refuse(tag, "duplicate", labels.duplicate(tag));
				continue;
			}
			if (maxTags !== undefined && next.length >= maxTags) {
				refuse(tag, "limit", labels.limit(maxTags));
				continue;
			}
			const verdict = validate?.(tag, next) ?? true;
			if (verdict !== true) {
				refuse(tag, "invalid", verdict === false ? labels.invalid(tag) : verdict);
				continue;
			}
			next.push(tag);
			added.push(tag);
		}
		setError(message);
		if (added.length > 0) commit(next, labels.added(added));
		return refused;
	};

	/** Add the typed text. Refused text stays in the input so it can be fixed. */
	const addDraft = (text: string) => {
		const refused = addTags(splitTags(text, delimiters));
		setDraft(refused.join(`${delimiters[0] ?? ","} `));
	};

	/** Take the new text of the input, and add it when a delimiter was typed. */
	const readText = (text: string, previous: string) => {
		// Read delimiters from the text and not the key: touch keyboards send no usable key.
		// Refused text can hold some already, so only a new one splits.
		const added = delimiters.some(
			(delimiter) =>
				delimiter !== "" && text.split(delimiter).length > previous.split(delimiter).length,
		);
		if (added) {
			addDraft(text);
			return;
		}
		setError(null);
		setDraft(text);
	};

	/** Remove a tag, then focus the stop at `focusIndex` of the shorter list. */
	const removeAt = (index: number, focusIndex: number) => {
		const tag = tags[index];
		if (tag === undefined || locked) return;
		pendingFocusRef.current = focusIndex;
		setError(null);
		commit(
			tags.filter((_, position) => position !== index),
			labels.removed(tag),
		);
	};

	/**
	 * Move focus between tags and the input. Returns false at the ends.
	 * @returns Whether there was a stop to move to
	 */
	const moveFrom = (current: Element, offset: number): boolean => {
		const stops = getStops();
		const target = stops[stops.findIndex((stop) => stop === current) + offset];
		target?.focus();
		return target !== undefined;
	};

	const handleTagKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
		switch (event.key) {
			case rtl ? "ArrowRight" : "ArrowLeft":
				moveFrom(event.currentTarget, -1);
				break;
			case rtl ? "ArrowLeft" : "ArrowRight":
				moveFrom(event.currentTarget, 1);
				break;
			case "Home":
				getStops()[0]?.focus();
				break;
			case "End":
				getStops().at(-1)?.focus();
				break;
			case "Backspace":
				removeAt(index, Math.max(0, index - 1));
				break;
			case "Delete":
				removeAt(index, index);
				break;
			default:
				return;
		}
		event.preventDefault();
	};

	const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		onKeyDown?.(event);
		// While an input method is composing, Enter confirms the candidate. Safari ends
		// the composition before that key, which then only has code 229.
		if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
		if (event.key === "Enter") {
			// With nothing typed, Enter keeps its native meaning: submit the form.
			if (draft.trim() === "") return;
			event.preventDefault();
			addDraft(draft);
			return;
		}
		if (draft !== "" || tags.length === 0) return;
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
		if (event.key === "Backspace") {
			if (event.repeat) return; // Holding Backspace to clear text must not eat the tags.
			event.preventDefault();
			removeAt(tags.length - 1, tags.length - 1);
		} else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) {
			event.preventDefault();
			moveFrom(event.currentTarget, -1);
		} else if (event.key === "Home") {
			event.preventDefault();
			getStops()[0]?.focus();
		}
	};

	return (
		<div className="grid w-full gap-1.5">
			<div
				ref={boxRef}
				data-invalid={ariaInvalid === true || ariaInvalid === "true" || error !== null || undefined}
				className={cn(
					"flex min-h-[var(--control-height-md,2.5rem)] w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-[var(--space-2,0.5rem)] py-1.5 text-sm text-foreground",
					"shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
					"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
					"hover:border-ring/30 hover:shadow-md",
					"has-[[data-tag-draft]:focus-visible]:border-ring/50 has-[[data-tag-draft]:focus-visible]:ring-2 has-[[data-tag-draft]:focus-visible]:ring-ring has-[[data-tag-draft]:focus-visible]:ring-offset-2",
					"forced-colors:has-[[data-tag-draft]:focus-visible]:[outline:2px_solid_CanvasText]",
					"data-[invalid]:border-destructive",
					disabled && "cursor-not-allowed bg-muted/40 text-muted-foreground shadow-none hover:border-input hover:shadow-none",
					className,
				)}
				onPointerDown={(event) => {
					// A press on the empty part of the box goes to the input.
					if (event.target !== event.currentTarget) return;
					event.preventDefault();
					getStops().at(-1)?.focus();
				}}
			>
				{tags.length > 0 ? (
					<ul aria-label={labels.list} className="contents">
						{tags.map((tag, index) => (
							// Duplicates are possible, so the position is part of the key.
							<li key={`${tag}-${index}`} className="inline-flex max-w-full">
								<Tag
									variant={tagVariant}
									className="min-h-6 max-w-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-1 [&>span]:flex [&>span]:min-w-0 [&>span]:items-center [&>span]:gap-1"
								>
									<span className="truncate">{tag}</span>
									{locked ? null : (
										<button
											type="button"
											data-tag-remove=""
											tabIndex={-1}
											aria-label={labels.remove(tag)}
											className="-me-2 inline-flex size-6 shrink-0 items-center justify-center rounded-full focus:outline-hidden transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-foreground/10 active:scale-[0.98] motion-reduce:transition-none"
											onKeyDown={(event) => handleTagKeyDown(event, index)}
											onClick={() => removeAt(index, tags.length - 1)}
										>
											<svg
												xmlns="http://www.w3.org/2000/svg"
												viewBox="0 0 24 24"
												fill="none"
												stroke="currentColor"
												strokeWidth="2.5"
												strokeLinecap="round"
												className="size-3"
												aria-hidden="true"
											>
												<path d="M18 6 6 18M6 6l12 12" />
											</svg>
										</button>
									)}
								</Tag>
							</li>
						))}
					</ul>
				) : null}
				<input
					ref={inputRef}
					form={form}
					data-tag-draft=""
					type="text"
					value={draft}
					disabled={disabled}
					readOnly={readOnly}
					required={required && tags.length === 0}
					aria-required={required || undefined}
					aria-invalid={error !== null ? true : ariaInvalid}
					aria-describedby={cn(ariaDescribedBy, error !== null && errorId) || undefined}
					placeholder={tags.length === 0 ? placeholder : undefined}
					className="h-6 min-w-24 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm disabled:cursor-not-allowed"
					onChange={(event) => {
						// Unfinished text of an input method can hold a delimiter, such as a space.
						if (composedFromRef.current === null) readText(event.target.value, draft);
						else setDraft(event.target.value);
					}}
					onCompositionStart={(event) => {
						onCompositionStart?.(event);
						composedFromRef.current = draft;
					}}
					onCompositionEnd={(event) => {
						onCompositionEnd?.(event);
						const previous = composedFromRef.current ?? draft;
						composedFromRef.current = null;
						readText(event.currentTarget.value, previous);
					}}
					onKeyDown={handleInputKeyDown}
					onPaste={(event) => {
						onPaste?.(event);
						if (event.defaultPrevented || locked) return;
						const text = event.clipboardData.getData("text");
						// A text input drops line breaks, so split multi-line text before it does.
						if (!/[\r\n]/.test(text)) return;
						event.preventDefault();
						// Replace the selected text, as a normal paste does.
						const { selectionStart, selectionEnd } = event.currentTarget;
						const before = draft.slice(0, selectionStart ?? draft.length);
						addDraft(before + text + draft.slice(selectionEnd ?? draft.length));
					}}
					onBlur={(event) => {
						onBlur?.(event);
						if (addOnBlur && draft.trim() !== "") addDraft(draft);
					}}
					{...props}
				/>
			</div>
			{error !== null ? (
				<p id={errorId} role="alert" className="text-xs text-destructive">
					{error}
				</p>
			) : null}
			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
			{name
				? tags.map((tag, index) => (
						<input
							key={`${tag}-${index}`}
							type="hidden"
							name={name}
							form={form}
							value={tag}
							disabled={disabled}
						/>
					))
				: null}
		</div>
	);
}
