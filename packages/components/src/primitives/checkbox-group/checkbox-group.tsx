"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckboxGroup as CheckboxGroupPrimitive } from "@base-ui/react/checkbox-group";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";

interface CheckboxGroupContextValue {
	name: string | undefined;
	/** True while the group is required and nothing is ticked. */
	missing: boolean;
}

const CheckboxGroupContext = React.createContext<CheckboxGroupContextValue | null>(null);

/**
 * Read the group context, or fail with a message that names the part.
 * @returns The nearest group's context
 */
function useCheckboxGroup(part: string): CheckboxGroupContextValue {
	const context = React.useContext(CheckboxGroupContext);
	if (!context) throw new Error(`${part} must be used inside CheckboxGroup`);
	return context;
}

/** Props for {@link CheckboxGroup}. */
export interface CheckboxGroupProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
	/** Forwarded ref onto the root `role="group"` element. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled list of ticked values. */
	value?: string[];
	/** Ticked values on first render when uncontrolled. */
	defaultValue?: string[];
	/** Called with the new list of ticked values. */
	onValueChange?: (value: string[]) => void;
	/** Every value in the group. Needed only with a {@link CheckboxGroupParent}. */
	allValues?: string[];
	/** Form field name. Each ticked value is submitted under it. */
	name?: string;
	/** Disable every checkbox. */
	disabled?: boolean;
	/** Require at least one ticked checkbox before the form can be submitted. */
	required?: boolean;
}

/**
 * Shared state for a set of checkboxes, with an optional select-all parent
 * that shows a mixed state when only some are ticked.
 * @example
 * ```tsx
 * <CheckboxGroup aria-label="Toppings" allValues={["olives", "basil"]}>
 *   <CheckboxGroupParent>All toppings</CheckboxGroupParent>
 *   <CheckboxGroupItem value="olives">Olives</CheckboxGroupItem>
 *   <CheckboxGroupItem value="basil">Basil</CheckboxGroupItem>
 * </CheckboxGroup>
 * ```
 * @returns A labelled group of checkboxes.
 */
export function CheckboxGroup({
	ref,
	value: valueProp,
	defaultValue,
	onValueChange,
	allValues,
	name,
	disabled = false,
	required = false,
	className,
	children,
	...props
}: CheckboxGroupProps) {
	const [innerValue, setInnerValue] = React.useState<string[]>(defaultValue ?? []);
	const value = valueProp ?? innerValue;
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

	// A form reset ticks whichever inputs the browser holds as the default, so
	// point that at the value to show, and bring React state back with it.
	useFormReset(rootRef, () => {
		const target = valueProp ?? defaultValue ?? [];
		for (const row of rootRef.current?.querySelectorAll<HTMLElement>("[data-checkbox-row]") ?? []) {
			const input = row.querySelector("input");
			if (!input) continue;
			const own = row.dataset.checkboxRow;
			// The parent row carries no value: it is ticked when every option is.
			input.defaultChecked = own ? target.includes(own) : target.length === allValues?.length;
		}
		setInnerValue(defaultValue ?? []);
	});

	const missing = required && value.length === 0;
	const context = React.useMemo(() => ({ name, missing }), [name, missing]);
	return (
		<CheckboxGroupPrimitive
			ref={setRoot}
			value={value}
			onValueChange={(next) => {
				setInnerValue(next);
				onValueChange?.(next);
			}}
			allValues={allValues}
			disabled={disabled}
			className={cn("grid gap-[var(--gap-sm,0.5rem)]", className)}
			{...props}
		>
			<CheckboxGroupContext.Provider value={context}>{children}</CheckboxGroupContext.Provider>
		</CheckboxGroupPrimitive>
	);
}

/**
 * The checkbox box itself, drawn like `Checkbox`.
 * @returns The checkbox element
 */
function CheckboxGroupBox({
	missing = false,
	...props
}: {
	missing?: boolean;
	name?: string;
	value?: string;
	parent?: boolean;
	disabled?: boolean;
	"aria-labelledby": string;
	"aria-describedby"?: string;
}) {
	const inputRef = React.useRef<HTMLInputElement>(null);
	// "At least one" has no native equivalent for checkboxes: every box carries
	// the constraint while none is ticked, and none does after that. Set on the
	// input only, so a screen reader does not call each option required.
	React.useEffect(() => {
		if (inputRef.current) inputRef.current.required = missing;
	}, [missing]);
	return (
		<CheckboxPrimitive.Root
			inputRef={inputRef}
			className={cn(
				"group relative inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
				"hover:border-ring/50 hover:shadow-md",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				"data-[disabled]:cursor-not-allowed",
				"data-[checked]:border-primary data-[checked]:bg-primary data-[checked]:text-primary-foreground",
				"data-[indeterminate]:border-primary data-[indeterminate]:bg-primary data-[indeterminate]:text-primary-foreground",
			)}
			{...props}
		>
			<CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
				<svg
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="3"
					strokeLinecap="round"
					strokeLinejoin="round"
					className="size-3.5"
					aria-hidden="true"
				>
					<polyline points="20 6 9 17 4 12" className="group-data-[indeterminate]:hidden" />
					<line
						x1="5"
						y1="12"
						x2="19"
						y2="12"
						className="hidden group-data-[indeterminate]:block"
					/>
				</svg>
			</CheckboxPrimitive.Indicator>
		</CheckboxPrimitive.Root>
	);
}

const rowClassName =
	"flex min-h-6 w-fit cursor-pointer items-start gap-[var(--gap-sm,0.5rem)] text-sm text-foreground has-[[data-disabled]]:cursor-not-allowed has-[[data-disabled]]:opacity-50";

/** Props for {@link CheckboxGroupItem}. */
export interface CheckboxGroupItemProps
	extends Omit<React.LabelHTMLAttributes<HTMLLabelElement>, "htmlFor"> {
	/** Forwarded ref onto the row's `<label>`. */
	ref?: React.Ref<HTMLLabelElement>;
	/** Value added to the group when ticked. */
	value: string;
	/** Disable this checkbox only. Select-all leaves it as it is. */
	disabled?: boolean;
	/** Secondary text under the label, read as the checkbox's description. */
	description?: React.ReactNode;
}

/**
 * One labelled checkbox in a {@link CheckboxGroup}.
 * @returns A label row whose whole area toggles the checkbox.
 */
export function CheckboxGroupItem({
	ref,
	value,
	disabled,
	description,
	className,
	children,
	...props
}: CheckboxGroupItemProps) {
	const { name, missing } = useCheckboxGroup("CheckboxGroupItem");
	const labelId = React.useId();
	const descriptionId = React.useId();
	return (
		<label ref={ref} data-checkbox-row={value} className={cn(rowClassName, className)} {...props}>
			<span className="flex h-5 items-center">
				<CheckboxGroupBox
					value={value}
					name={name}
					disabled={disabled}
					missing={missing}
					aria-labelledby={labelId}
					aria-describedby={description ? descriptionId : undefined}
				/>
			</span>
			<span className="grid gap-0.5">
				<span id={labelId} className="font-medium leading-5">
					{children}
				</span>
				{description ? (
					<span id={descriptionId} className="text-xs text-muted-foreground">
						{description}
					</span>
				) : null}
			</span>
		</label>
	);
}

/** Props for {@link CheckboxGroupParent}. */
export interface CheckboxGroupParentProps
	extends Omit<React.LabelHTMLAttributes<HTMLLabelElement>, "htmlFor"> {
	/** Forwarded ref onto the row's `<label>`. */
	ref?: React.Ref<HTMLLabelElement>;
	/** Disable select-all without disabling the group. */
	disabled?: boolean;
}

/**
 * The select-all checkbox of a {@link CheckboxGroup}. Ticked when every value
 * in `allValues` is, mixed when only some are. Pressing it cycles through
 * all, none and the last mixed selection.
 * @returns A label row with a tri-state checkbox. It is never submitted.
 */
export function CheckboxGroupParent({
	ref,
	disabled,
	className,
	children,
	...props
}: CheckboxGroupParentProps) {
	useCheckboxGroup("CheckboxGroupParent");
	const labelId = React.useId();
	return (
		<label ref={ref} data-checkbox-row="" className={cn(rowClassName, className)} {...props}>
			<span className="flex h-5 items-center">
				<CheckboxGroupBox parent disabled={disabled} aria-labelledby={labelId} />
			</span>
			<span id={labelId} className="font-medium leading-5">
				{children}
			</span>
		</label>
	);
}
