"use client";

import * as React from "react";
import { isImeKey } from "../../_shared/is-ime-key.js";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../input/input.js";

/** Props for {@link SearchField}. */
export interface SearchFieldProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "type" | "size"
> {
	/** Controlled query text. */
	value?: string;
	/** Initial query text for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the new text on every change, and with `""` when cleared. */
	onValueChange?: (value: string) => void;
	/** Called with the current text when Enter is pressed. A surrounding form still submits. */
	onSearch?: (value: string) => void;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/** Extra classes for the outer wrapper, for example a width. */
	className?: string;
	/** Ref to the input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * A search input with a leading icon and a clear button. Enter runs `onSearch`
 * and Escape empties the field.
 * @example
 * ```tsx
 * <SearchField aria-label="Search orders" placeholder="Search orders" onSearch={runSearch} />
 * ```
 * @returns A searchbox with a clear button that appears once there is text.
 */
export function SearchField({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	onSearch,
	clearLabel = "Clear search",
	className,
	disabled,
	readOnly,
	onChange,
	onKeyDown,
	ref,
	...props
}: SearchFieldProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);

	useFormReset(inputRef, () => setInternalValue(defaultValue));

	const value = valueProp ?? internalValue;
	const editable = !disabled && !readOnly;

	// Dialogs and popovers listen for Escape on the document, before React does,
	// and leave it alone once it is prevented. The window hears it first.
	const clearsOnEscape = value !== "" && editable;
	React.useEffect(() => {
		const input = inputRef.current;
		const view = input?.ownerDocument.defaultView;
		if (!clearsOnEscape || !view) return;
		const claimEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape" && event.target === input && !isImeKey(event)) {
				event.preventDefault();
			}
		};
		view.addEventListener("keydown", claimEscape, true);
		return () => view.removeEventListener("keydown", claimEscape, true);
	}, [clearsOnEscape]);

	// Empty the real input and let it report, so `onChange` and a surrounding
	// Field hear about it as they would from typing.
	const clear = () => {
		const input = inputRef.current;
		if (!input) return;
		// React ignores a value written through its own patched setter.
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "");
		input.dispatchEvent(new Event("input", { bubbles: true }));
	};

	return (
		<div className={cn("relative w-full", className)}>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground"
				aria-hidden="true"
			>
				<circle cx="11" cy="11" r="7" />
				<line x1="21" y1="21" x2="16.5" y2="16.5" />
			</svg>
			<Input
				enterKeyHint="search"
				autoComplete="off"
				{...props}
				ref={inputRef}
				type="search"
				value={value}
				disabled={disabled}
				readOnly={readOnly}
				onChange={(event) => {
					onChange?.(event);
					setInternalValue(event.currentTarget.value);
					onValueChange?.(event.currentTarget.value);
				}}
				onKeyDown={(event) => {
					// Escape arrives prevented already, so watch for the consumer's own call.
					const { preventDefault } = event;
					let prevented = false;
					event.preventDefault = () => {
						prevented = true;
						preventDefault.call(event);
					};
					onKeyDown?.(event);
					// Enter and Escape during IME composition belong to the IME.
					if (prevented || isImeKey(event.nativeEvent)) return;
					if (event.key === "Enter") onSearch?.(value);
					if (event.key === "Escape" && clearsOnEscape) {
						event.preventDefault();
						event.stopPropagation();
						clear();
					}
				}}
				className={cn(
					"ps-9 pe-10 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
					// The browser's own clear button would double ours.
					"[&::-webkit-search-cancel-button]:appearance-none",
				)}
			/>
			{value !== "" && editable ? (
				<button
					type="button"
					aria-label={clearLabel}
					onClick={() => {
						clear();
						inputRef.current?.focus();
					}}
					className={cn(
						"absolute inset-y-0 end-1.5 my-auto inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground",
						"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
						"hover:bg-accent hover:text-accent-foreground hover:shadow-sm",
						"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
						"active:scale-[0.98]",
					)}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						className="size-3.5"
						aria-hidden="true"
					>
						<line x1="18" y1="6" x2="6" y2="18" />
						<line x1="6" y1="6" x2="18" y2="18" />
					</svg>
				</button>
			) : null}
		</div>
	);
}
