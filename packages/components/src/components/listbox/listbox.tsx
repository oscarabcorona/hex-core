"use client";

import { ListboxPreview as ListboxPrimitive } from "@base-ui/react/listbox";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";

interface ListboxBaseProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
	/** Forwarded ref onto the `role="listbox"` element. */
	ref?: React.Ref<HTMLDivElement>;
	/** Form field name. Each selected value is submitted under it. */
	name?: string;
	/** Disable the whole list. */
	disabled?: boolean;
	/** Announce that a choice is required. Validate the value yourself on submit. */
	required?: boolean;
	/** Layout and arrow key direction. Default `"vertical"`. */
	orientation?: "vertical" | "horizontal";
}

/** Props for a {@link Listbox} that holds one value. */
export interface ListboxSingleProps extends ListboxBaseProps {
	/** Allow several selected options. Default `false`. */
	multiple?: false;
	/** Controlled selected value, or `null` when nothing is selected. */
	value?: string | null;
	/** Selected value on first render when uncontrolled. */
	defaultValue?: string | null;
	/** Called with the value the user picks. */
	onValueChange?: (value: string | null) => void;
}

/** Props for a {@link Listbox} that holds several values. */
export interface ListboxMultipleProps extends ListboxBaseProps {
	/** Allow several selected options. */
	multiple: true;
	/** Controlled selected values. */
	value?: string[];
	/** Selected values on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new list of selected values. */
	onValueChange?: (value: string[]) => void;
}

/** Props for {@link Listbox}. `multiple` decides whether values are strings or arrays. */
export type ListboxProps = ListboxSingleProps | ListboxMultipleProps;

/**
 * Turn either value shape into a list; `undefined` means "not provided".
 * @returns The values as a list, or `undefined`
 */
function toList(value: string | string[] | null | undefined): string[] | undefined {
	if (value === undefined) return undefined;
	if (value === null) return [];
	return typeof value === "string" ? [value] : value;
}

/**
 * An always-visible list of options to pick one or several from. Arrow keys,
 * Home, End and typing the first letters move through it.
 * @example
 * ```tsx
 * <Listbox aria-label="Fruit" defaultValue="apple">
 *   <ListboxItem value="apple">Apple</ListboxItem>
 *   <ListboxItem value="pear">Pear</ListboxItem>
 * </Listbox>
 * ```
 * @returns A focusable listbox.
 */
export function Listbox(props: ListboxProps) {
	const {
		ref,
		multiple: _multiple,
		value,
		defaultValue,
		onValueChange: _onValueChange,
		name,
		disabled = false,
		required = false,
		orientation = "vertical",
		className,
		children,
		...rest
	} = props;
	const [innerValue, setInnerValue] = React.useState<string[]>(() => toList(defaultValue) ?? []);
	const selected = toList(value) ?? innerValue;
	const rootRef = React.useRef<HTMLDivElement | null>(null);
	const setRoot = React.useCallback(
		(node: HTMLDivElement | null) => {
			rootRef.current = node;
			const cleanup = typeof ref === "function" ? ref(node) : undefined;
			if (ref && typeof ref !== "function") ref.current = node;
			return () => {
				rootRef.current = null;
				if (typeof cleanup === "function") cleanup();
				else if (typeof ref === "function") ref(null);
				else if (ref) ref.current = null;
			};
		},
		[ref],
	);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(rootRef, () => setInnerValue(toList(defaultValue) ?? []));

	const list = (
		<ListboxPrimitive.List
			ref={setRoot}
			aria-required={required || undefined}
			className={cn(
				"flex max-h-72 w-full gap-0.5 overflow-auto rounded-md border border-input bg-background p-[var(--space-1,0.25rem)] text-sm text-foreground shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				"aria-invalid:border-destructive data-[disabled]:opacity-50",
				orientation === "vertical" ? "flex-col" : "flex-row",
				className,
			)}
			{...rest}
		>
			{children}
		</ListboxPrimitive.List>
	);

	return (
		<>
			{props.multiple ? (
				<ListboxPrimitive.Root<string, true>
					multiple
					value={selected}
					onValueChange={(next) => {
						setInnerValue(next);
						props.onValueChange?.(next);
					}}
					disabled={disabled}
					orientation={orientation}
				>
					{list}
				</ListboxPrimitive.Root>
			) : (
				<ListboxPrimitive.Root<string>
					value={selected[0] ?? null}
					onValueChange={(next) => {
						setInnerValue(toList(next) ?? []);
						props.onValueChange?.(next);
					}}
					disabled={disabled}
					orientation={orientation}
				>
					{list}
				</ListboxPrimitive.Root>
			)}
			{name
				? selected.map((item) => (
						<input key={item} type="hidden" name={name} value={item} disabled={disabled} />
					))
				: null}
		</>
	);
}

/** Props for {@link ListboxItem}. */
export interface ListboxItemProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the `role="option"` element. */
	ref?: React.Ref<HTMLElement>;
	/** Value reported when this option is selected. Unique in the list. */
	value: string;
	/** Disable this option only. */
	disabled?: boolean;
	/** Text that typing matches against. Default: the option's text content. */
	textValue?: string;
}

/**
 * One option of a {@link Listbox}, with a check mark while selected.
 * @returns A `role="option"` row.
 */
export function ListboxItem({
	ref,
	value,
	disabled,
	textValue,
	className,
	children,
	...props
}: ListboxItemProps) {
	return (
		<ListboxPrimitive.Item
			ref={ref}
			value={value}
			disabled={disabled}
			label={textValue}
			className={cn(
				"relative flex min-h-8 shrink-0 cursor-pointer select-none items-center gap-[var(--gap-sm,0.5rem)] rounded-sm py-1.5 ps-[var(--space-2,0.5rem)] pe-[var(--space-8,2rem)] text-start outline-none",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:bg-accent hover:text-accent-foreground",
				"focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
				"data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[selected]:font-medium",
				"data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
				"[&_svg]:size-4 [&_svg]:shrink-0",
				className,
			)}
			{...props}
		>
			{children}
			<ListboxPrimitive.ItemIndicator className="absolute end-2 inline-flex">
				<svg
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<polyline points="20 6 9 17 4 12" />
				</svg>
			</ListboxPrimitive.ItemIndicator>
		</ListboxPrimitive.Item>
	);
}

/** Props for {@link ListboxGroup}. */
export interface ListboxGroupProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the `role="group"` element. */
	ref?: React.Ref<HTMLDivElement>;
	/** Visible heading, and the group's accessible name. */
	label: React.ReactNode;
}

/**
 * A labelled section of options inside a {@link Listbox}.
 * @returns A `role="group"` with its heading.
 */
export function ListboxGroup({ ref, label, className, children, ...props }: ListboxGroupProps) {
	return (
		<ListboxPrimitive.Group
			ref={ref}
			className={cn("flex shrink-0 flex-col gap-0.5 [&+&]:mt-[var(--space-2,0.5rem)]", className)}
			{...props}
		>
			<ListboxPrimitive.GroupLabel className="px-[var(--space-2,0.5rem)] py-1.5 text-xs font-medium text-muted-foreground">
				{label}
			</ListboxPrimitive.GroupLabel>
			{children}
		</ListboxPrimitive.Group>
	);
}
