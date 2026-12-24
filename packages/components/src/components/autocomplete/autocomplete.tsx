"use client";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../../primitives/input/input.js";
import { Popover, PopoverAnchor, PopoverContent } from "../popover/popover.js";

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
	/** Ref to the input. Needs React 19. */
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
	onKeyDown,
	ref,
	...props
}: AutocompleteProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const [open, setOpen] = React.useState(false);
	const inputRef = React.useRef<HTMLInputElement>(null);
	const boxRef = React.useRef<HTMLDivElement>(null);
	const popupRef = React.useRef<HTMLDivElement>(null);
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
	const isOpen = open && (matches.length > 0 || emptyText !== undefined);

	const change = (next: string) => {
		setInternalValue(next);
		onValueChange?.(next);
	};

	return (
		<AutocompletePrimitive.Root
			items={items}
			filteredItems={matches}
			itemToStringValue={(item: AutocompleteSuggestion) => item.value}
			value={value}
			onValueChange={change}
			open={isOpen}
			onOpenChange={(next, { reason, event }) => {
				// Base UI doesn't know our Popover, and takes its padding and scrollbar for outside.
				const inPopup = event.target instanceof Node && popupRef.current?.contains(event.target);
				if (reason !== "outside-press" || !inPopup) setOpen(next);
			}}
			openOnInputClick={openOnClick}
			autoHighlight={autoHighlight}
			id={id}
			name={name}
			form={form}
			disabled={disabled}
			readOnly={readOnly}
			required={required}
		>
			{/* Our Popover and not Base UI's popup: inside a Dialog, Radix has to know
			    the list is a layer above it, for the pointer, the wheel and Escape. */}
			<Popover
				open={isOpen}
				onOpenChange={(next) => {
					if (!next) setOpen(false);
				}}
			>
				<PopoverAnchor asChild>
					<div ref={boxRef} className={cn("relative w-full", className)}>
						<AutocompletePrimitive.Input
							{...props}
							ref={inputRef}
							form={form}
							onKeyDown={(event) => {
								onKeyDown?.(event);
								// The popover already used this Escape to close the list. Base UI
								// would take it as a second one and clear the text.
								if (event.key === "Escape" && event.nativeEvent.defaultPrevented) {
									event.preventBaseUIHandler();
								}
							}}
							render={
								<Input className="pe-10 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive" />
							}
						/>
						{readOnly ? null : (
							<AutocompletePrimitive.Clear
								aria-label={clearLabel}
								// While the list is open, Tab leaves the field and closes it.
								tabIndex={isOpen ? -1 : 0}
								className={cn(
									"absolute inset-y-0 end-1.5 my-auto inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground",
									"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
									"hover:bg-accent hover:text-accent-foreground hover:shadow-sm",
									"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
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
				</PopoverAnchor>
				<PopoverContent
					ref={popupRef}
					role="presentation"
					align="start"
					className="max-h-[min(18rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1"
					// Focus stays in the input the whole time, also when the padding or the scrollbar is pressed.
					onMouseDown={(event) => event.preventDefault()}
					onOpenAutoFocus={(event) => event.preventDefault()}
					onCloseAutoFocus={(event) => event.preventDefault()}
					onInteractOutside={(event) => {
						if (event.target instanceof Node && boxRef.current?.contains(event.target)) {
							event.preventDefault();
						}
					}}
				>
					{emptyText === undefined ? null : (
						<AutocompletePrimitive.Empty className="text-sm text-muted-foreground [&:not(:empty)]:px-[var(--space-2,0.5rem)] [&:not(:empty)]:py-1.5">
							{emptyText}
						</AutocompletePrimitive.Empty>
					)}
					<AutocompletePrimitive.List className="outline-none">
						{(item: AutocompleteSuggestion) => (
							<AutocompletePrimitive.Item
								key={item.value}
								value={item}
								disabled={item.disabled}
								onClick={() => {
									if (readOnly) return;
									// Base UI only fills the input from its own popup part.
									change(item.value);
									onSuggestionSelect?.(item);
								}}
								className={cn(
									"flex cursor-default select-none flex-col rounded-sm px-[var(--space-2,0.5rem)] py-1.5 text-sm outline-none",
									"data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground",
									"forced-colors:data-[highlighted]:[outline:2px_solid_CanvasText] forced-colors:data-[highlighted]:-outline-offset-2",
									"data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
								)}
							>
								<span>{item.value}</span>
								{item.description ? (
									<span className="text-xs text-muted-foreground">{item.description}</span>
								) : null}
							</AutocompletePrimitive.Item>
						)}
					</AutocompletePrimitive.List>
				</PopoverContent>
			</Popover>
		</AutocompletePrimitive.Root>
	);
}
