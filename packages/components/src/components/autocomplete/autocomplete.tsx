"use client";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../../primitives/input/input.js";

/** One entry in the {@link Autocomplete} list. */
export interface AutocompleteSuggestion {
	/** Text placed in the input when chosen. It must be unique in the list. */
	value: string;
	/** Second line that helps tell similar entries apart. It is not searched. */
	description?: string;
	/** Show the entry but do not let it be chosen. */
	disabled?: boolean;
}

/** Props for {@link Autocomplete}. */
export interface AutocompleteProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "onSelect" | "type" | "role" | "size" | "list"
> {
	/** Suggestions to offer, as plain strings or as objects with a description. */
	suggestions: readonly (string | AutocompleteSuggestion)[];
	/** Controlled input text. */
	value?: string;
	/** Initial input text for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the text whenever it changes, by typing, choosing or clearing. */
	onValueChange?: (value: string) => void;
	/** Called with the suggestion the user picked from the list. */
	onSuggestionSelect?: (suggestion: AutocompleteSuggestion) => void;
	/** How typed text narrows the list. Use `none` when a server already filtered it. */
	filter?: "contains" | "startsWith" | "none";
	/** Open the list when the empty input is clicked, before any typing. */
	openOnClick?: boolean;
	/** Highlight the first match while typing, so Enter picks it. */
	autoHighlight?: boolean;
	/** Text shown when nothing matches. Without it the list just closes. */
	emptyText?: string;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/** Extra classes for the outer wrapper, for example a width. */
	className?: string;
	/** Ref to the input. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * A text input that suggests completions but accepts anything. The value is
 * the text itself, so it can be something that is not in the list.
 * @example
 * ```tsx
 * <Autocomplete aria-label="City" suggestions={["Lima", "Lisbon", "London"]} />
 * ```
 * @returns A combobox input with a popup list of suggestions.
 */
export function Autocomplete({
	suggestions,
	value: valueProp,
	defaultValue = "",
	onValueChange,
	onSuggestionSelect,
	filter = "contains",
	openOnClick = false,
	autoHighlight = false,
	emptyText,
	clearLabel = "Clear",
	id,
	name,
	form,
	disabled,
	readOnly,
	required,
	className,
	ref,
	...props
}: AutocompleteProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const [open, setOpen] = React.useState(false);
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);

	useFormReset(inputRef, () => {
		setInternalValue(defaultValue);
		setOpen(false);
	});

	const matcher = AutocompletePrimitive.useFilter();
	const value = valueProp ?? internalValue;

	const items = suggestions.map((suggestion) =>
		typeof suggestion === "string" ? { value: suggestion } : suggestion,
	);
	const query = value.trim();
	const matches =
		filter === "none" || query === ""
			? items
			: items.filter((item) => matcher[filter](item.value, query));
	const hasPopup = matches.length > 0 || emptyText !== undefined;

	return (
		<AutocompletePrimitive.Root
			items={items}
			filteredItems={matches}
			itemToStringValue={(item: AutocompleteSuggestion) => item.value}
			value={value}
			onValueChange={(next) => {
				setInternalValue(next);
				onValueChange?.(next);
			}}
			open={open && hasPopup}
			onOpenChange={(next) => setOpen(next)}
			openOnInputClick={openOnClick}
			autoHighlight={autoHighlight}
			id={id}
			name={name}
			form={form}
			disabled={disabled}
			readOnly={readOnly}
			required={required}
		>
			<div className={cn("relative w-full", className)}>
				<AutocompletePrimitive.Input
					{...props}
					ref={inputRef}
					form={form}
					render={
						<Input className="pe-10 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive" />
					}
				/>
				{readOnly ? null : (
					<AutocompletePrimitive.Clear
						aria-label={clearLabel}
						// The open list hides everything around it from screen readers, and a
						// hidden button must not take focus.
						tabIndex={open && hasPopup ? -1 : 0}
						className={cn(
							"absolute inset-y-0 end-1.5 my-auto inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground",
							"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
							"hover:bg-accent hover:text-accent-foreground hover:shadow-sm",
							"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							"active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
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
					</AutocompletePrimitive.Clear>
				)}
			</div>
			<AutocompletePrimitive.Portal>
				<AutocompletePrimitive.Positioner
					sideOffset={4}
					align="start"
					className="z-50 outline-none"
				>
					<AutocompletePrimitive.Popup
						className={cn(
							"max-h-[min(18rem,var(--available-height))] w-[var(--anchor-width)] overflow-y-auto rounded-md border border-foreground/[0.08] bg-popover p-1 text-popover-foreground shadow-md",
							"transition-all duration-[var(--duration-fast,150ms)] ease-out motion-reduce:transition-none",
							"data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
						)}
					>
						{emptyText === undefined ? null : (
							<AutocompletePrimitive.Empty className="text-sm text-muted-foreground not-empty:px-[var(--space-2,0.5rem)] not-empty:py-1.5">
								{emptyText}
							</AutocompletePrimitive.Empty>
						)}
						<AutocompletePrimitive.List className="outline-none">
							{(item: AutocompleteSuggestion) => (
								<AutocompletePrimitive.Item
									key={item.value}
									value={item}
									disabled={item.disabled}
									onClick={() => onSuggestionSelect?.(item)}
									className={cn(
										"flex cursor-default select-none flex-col rounded-sm px-[var(--space-2,0.5rem)] py-1.5 text-sm outline-none",
										"data-highlighted:bg-accent data-highlighted:text-accent-foreground",
										"data-disabled:pointer-events-none data-disabled:opacity-50",
									)}
								>
									<span>{item.value}</span>
									{item.description ? (
										<span className="text-xs text-muted-foreground">{item.description}</span>
									) : null}
								</AutocompletePrimitive.Item>
							)}
						</AutocompletePrimitive.List>
					</AutocompletePrimitive.Popup>
				</AutocompletePrimitive.Positioner>
			</AutocompletePrimitive.Portal>
		</AutocompletePrimitive.Root>
	);
}
