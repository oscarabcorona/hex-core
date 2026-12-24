"use client";

import * as React from "react";
import { isImeKey } from "../../_shared/is-ime-key.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../../primitives/input/input.js";

type FinishReason = "enter" | "escape" | "blur";

interface EditorProps {
	initialValue: string;
	label: string;
	required: boolean;
	maxLength?: number;
	blurBehavior: "commit" | "cancel" | "none";
	className?: string;
	onCommit: (draft: string, reason: FinishReason) => void;
	onCancel: (reason: FinishReason) => void;
}

/**
 * The input shown while editing. It mounts for each edit, so its draft always
 * starts from the committed value.
 * @returns The focused text input.
 */
function EditableEditor({
	initialValue,
	label,
	required,
	maxLength,
	blurBehavior,
	className,
	onCommit,
	onCancel,
}: EditorProps) {
	const [draft, setDraft] = React.useState(initialValue);
	const inputRef = React.useRef<HTMLInputElement>(null);
	// Removing a focused input makes some browsers fire blur, which must not
	// commit a draft that Escape or a form reset just dropped.
	const finishedRef = React.useRef(false);
	const missing = required && draft.trim() === "";

	React.useLayoutEffect(() => {
		finishedRef.current = false;
		return () => {
			finishedRef.current = true;
		};
	}, []);
	React.useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);
	// Dialogs and popovers listen for Escape on the document, before React does,
	// and leave it alone once it is prevented. The window hears it first.
	React.useEffect(() => {
		const input = inputRef.current;
		const view = input?.ownerDocument.defaultView;
		if (!view) return;
		const claimEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape" && event.target === input && !isImeKey(event)) {
				event.preventDefault();
			}
		};
		view.addEventListener("keydown", claimEscape, true);
		return () => view.removeEventListener("keydown", claimEscape, true);
	}, []);

	const cancel = (reason: FinishReason) => {
		finishedRef.current = true;
		onCancel(reason);
	};
	const commit = (reason: FinishReason) => {
		finishedRef.current = true;
		onCommit(draft, reason);
	};

	return (
		<Input
			ref={inputRef}
			value={draft}
			aria-label={label}
			aria-required={required || undefined}
			aria-invalid={missing || undefined}
			maxLength={maxLength}
			onChange={(event) => {
				// The owner may have kept the editor open after a commit.
				finishedRef.current = false;
				setDraft(event.currentTarget.value);
			}}
			onKeyDown={(event) => {
				if (isImeKey(event.nativeEvent)) return;
				if (event.key === "Enter") {
					// Enter finishes this edit; it must not submit the form around it.
					event.preventDefault();
					if (!missing) commit("enter");
				}
				if (event.key === "Escape") {
					event.preventDefault();
					event.stopPropagation();
					cancel("escape");
				}
			}}
			onBlur={() => {
				if (finishedRef.current || blurBehavior === "none") return;
				if (blurBehavior === "cancel" || missing) cancel("blur");
				else commit("blur");
			}}
			className={cn(
				"px-[var(--space-2,0.5rem)] aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
				className,
			)}
		/>
	);
}

/** Props for {@link Editable}. */
export interface EditableProps extends Omit<
	React.ComponentProps<"div">,
	"defaultValue" | "onChange" | "children"
> {
	/** What the text is, such as "Project name". Names both the preview and the input. */
	label: string;
	/** Controlled committed text. */
	value?: string;
	/** Initial committed text for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the new text when an edit is committed and the text changed. */
	onValueChange?: (value: string) => void;
	/** Controlled editing state. */
	editing?: boolean;
	/** Whether it starts in editing state for uncontrolled usage. */
	defaultEditing?: boolean;
	/** Called when editing starts or ends. */
	onEditingChange?: (editing: boolean) => void;
	/** What leaving the input does: save, discard, or stay in editing. */
	blurBehavior?: "commit" | "cancel" | "none";
	/** Shown in the preview when the text is empty. */
	placeholder?: string;
	/** Accessible hint on the preview button. Defaults to `Edit` and the label in lower case. */
	editLabel?: string;
	/** Refuse empty text: Enter does nothing, and leaving the input restores the old text. */
	required?: boolean;
	/** Longest text the input accepts. */
	maxLength?: number;
	/** Turn editing off and mute the preview. */
	disabled?: boolean;
	/** Form field name for the committed text. */
	name?: string;
	/** Extra classes for the preview and the input, for example a heading's text size. */
	textClassName?: string;
}

/**
 * Text that turns into an input when clicked. Enter saves, Escape restores the
 * old text, and focus returns to the preview after either key.
 * @example
 * ```tsx
 * <Editable label="Project name" defaultValue="Atlas" onValueChange={rename} />
 * ```
 * @returns A preview button, or a text input while editing.
 */
export function Editable({
	label,
	value: valueProp,
	defaultValue = "",
	onValueChange,
	editing: editingProp,
	defaultEditing = false,
	onEditingChange,
	blurBehavior = "commit",
	placeholder = "Empty",
	editLabel = `Edit ${label.toLowerCase()}`,
	required = false,
	maxLength,
	disabled = false,
	name,
	className,
	textClassName,
	ref,
	...props
}: EditableProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const [internalEditing, setInternalEditing] = React.useState(defaultEditing);
	const [resetCount, setResetCount] = React.useState(0);
	const rootRef = React.useRef<HTMLDivElement>(null);
	const attachRef = useMergedRef(rootRef, ref);
	const previewRef = React.useRef<HTMLButtonElement>(null);
	const returnFocusRef = React.useRef(false);

	const value = valueProp ?? internalValue;
	const editing = (editingProp ?? internalEditing) && !disabled;

	React.useEffect(() => {
		if (editing || !returnFocusRef.current) return;
		returnFocusRef.current = false;
		previewRef.current?.focus();
	}, [editing]);

	useFormReset(rootRef, () => {
		setInternalValue(defaultValue);
		setInternalEditing(defaultEditing);
		// A new key on the editor drops its draft when editing goes on.
		setResetCount((count) => count + 1);
	});

	const setEditing = (next: boolean) => {
		setInternalEditing(next);
		onEditingChange?.(next);
	};
	const finish = (reason: FinishReason) => {
		// After a blur the user is already somewhere else, so leave focus alone.
		returnFocusRef.current = reason !== "blur";
		setEditing(false);
	};

	return (
		<div {...props} ref={attachRef} className={cn("w-full", className)}>
			{editing ? (
				<EditableEditor
					key={resetCount}
					initialValue={value}
					label={label}
					required={required}
					maxLength={maxLength}
					blurBehavior={blurBehavior}
					className={textClassName}
					onCancel={finish}
					onCommit={(draft, reason) => {
						if (draft !== value) {
							setInternalValue(draft);
							onValueChange?.(draft);
						}
						finish(reason);
					}}
				/>
			) : (
				<button
					ref={previewRef}
					type="button"
					disabled={disabled}
					onClick={() => setEditing(true)}
					className={cn(
						"group flex min-h-[var(--control-height-md,2.5rem)] w-full cursor-text items-center gap-[var(--gap-sm,0.5rem)] rounded-md border border-transparent px-[var(--space-2,0.5rem)] text-start text-sm",
						"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
						"hover:border-input hover:bg-accent/50 hover:shadow-sm",
						"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
						"disabled:cursor-not-allowed disabled:opacity-50",
						textClassName,
					)}
				>
					<span className={cn("min-w-0 break-words", value === "" && "text-muted-foreground")}>
						{value === "" ? placeholder : value}
					</span>
					{/* Without this space some screen readers run the two texts together. */}{" "}
					<span className="sr-only">{editLabel}</span>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="size-3.5 shrink-0 text-muted-foreground"
						aria-hidden="true"
					>
						<path d="M12 20h9" />
						<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
					</svg>
				</button>
			)}
			{name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
		</div>
	);
}
