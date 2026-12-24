"use client";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../../primitives/input/input.js";

const FieldInvalidContext = React.createContext(false);

/** Finds the control a user types in or operates, skipping hidden form inputs. */
const CONTROL_SELECTOR = "input:not([type=hidden], [aria-hidden=true]), textarea, select, button";

/** A Switch or Checkbox inside FieldControl, as opposed to one that merely sits in the field. */
const TOGGLE_SELECTOR = "[data-field-control][aria-checked]";

/** Props for {@link Field}. */
export interface FieldProps extends React.ComponentProps<"div"> {
	/** Form name of the control. It wins over a `name` on the control itself. */
	name?: string;
	/** Disable the control and mute the label. */
	disabled?: boolean;
	/** Mark the field invalid from outside, for example from a server response. */
	invalid?: boolean;
	/**
	 * Custom check, run after the browser's own constraints pass. Return a
	 * message (or several) when the value is wrong, and `null` when it is fine.
	 * The value is the text, or `true` / `false` for a Switch or Checkbox. For
	 * those the message does not block submission, so add `required` as well.
	 */
	validate?: (value: unknown) => string | string[] | null | Promise<string | string[] | null>;
	/** When to check: as the control loses focus, or on every change. */
	validationMode?: "onBlur" | "onChange";
}

/**
 * Groups a label, a control, a description and an error, and connects them by
 * id. It holds no form state and needs no form library.
 * @example
 * ```tsx
 * <Field name="email">
 *   <FieldLabel>Email</FieldLabel>
 *   <FieldControl type="email" required />
 *   <FieldDescription>We only use it for receipts.</FieldDescription>
 *   <FieldError />
 * </Field>
 * ```
 * @returns The field wrapper.
 */
export function Field({
	invalid = false,
	validationMode = "onBlur",
	validate,
	className,
	ref,
	...props
}: FieldProps) {
	const [resetCount, setResetCount] = React.useState(0);
	const refocusRef = React.useRef(false);
	const rootRef = React.useRef<HTMLDivElement>(null);
	// Follows the element when a reset replaces it.
	const attachRef = React.useCallback(
		(node: HTMLDivElement | null) => {
			rootRef.current = node;
			if (typeof ref !== "function") {
				if (ref) ref.current = node;
				return undefined;
			}
			const cleanup = ref(node);
			if (typeof cleanup !== "function") return undefined;
			return () => {
				rootRef.current = null;
				cleanup();
			};
		},
		[ref],
	);

	// The primitive keeps its error and edited state through a form reset, and
	// only a new key clears them. An untouched field is left mounted.
	const ownerRef = React.useMemo(
		() => ({
			// The control knows its form, also when it names one with `form`.
			get current() {
				const field = rootRef.current;
				return field?.querySelector<HTMLElement>(CONTROL_SELECTOR) ?? field;
			},
		}),
		[],
	);
	useFormReset(ownerRef, () => {
		const field = rootRef.current;
		if (!field?.matches("[data-dirty], [data-invalid], [data-valid]")) return;
		refocusRef.current = field.querySelector(CONTROL_SELECTOR)?.matches(":focus") ?? false;
		setResetCount((count) => count + 1);
	});
	React.useEffect(() => {
		if (!refocusRef.current) return;
		refocusRef.current = false;
		rootRef.current?.querySelector<HTMLElement>(CONTROL_SELECTOR)?.focus();
	}, [resetCount]);

	// A switch or checkbox fires no text change, so the primitive never hears it.
	// Its state is on `aria-checked`, whichever library drew it.
	const actionsRef = React.useRef<FieldPrimitive.Root.Actions | null>(null);
	React.useEffect(() => {
		const field = rootRef.current;
		if (!field) return;
		const observer = new MutationObserver((records) => {
			const toggled = records.some(
				({ target }) => target instanceof Element && target.matches(TOGGLE_SELECTOR),
			);
			// In onBlur mode only an error on show is checked again, as for text.
			if (toggled && (validationMode === "onChange" || field.matches("[data-invalid]"))) {
				actionsRef.current?.validate();
			}
		});
		observer.observe(field, { attributeFilter: ["aria-checked"], subtree: true });
		return () => observer.disconnect();
	}, [resetCount, validationMode]);
	const runValidate = (value: unknown) => {
		const toggle = rootRef.current?.querySelector(TOGGLE_SELECTOR);
		return validate?.(toggle ? toggle.getAttribute("aria-checked") === "true" : value) ?? null;
	};

	return (
		<FieldInvalidContext.Provider value={invalid}>
			<FieldPrimitive.Root
				{...props}
				key={resetCount}
				ref={attachRef}
				invalid={invalid}
				validationMode={validationMode}
				validate={runValidate}
				actionsRef={actionsRef}
				className={cn("group/field grid w-full gap-[var(--space-2,0.5rem)]", className)}
			/>
		</FieldInvalidContext.Provider>
	);
}

/** Props for {@link FieldLabel}. */
export type FieldLabelProps = React.ComponentProps<"label">;

/**
 * The visible name of the control. Clicking it focuses the control.
 * @returns A label tied to the field's control.
 */
export function FieldLabel({ className, ...props }: FieldLabelProps) {
	return (
		<FieldPrimitive.Label
			{...props}
			className={cn("text-sm font-medium leading-none data-disabled:opacity-70", className)}
		/>
	);
}

/** Props for {@link FieldControl}. */
export interface FieldControlProps extends React.ComponentProps<"input"> {
	/** Connect the single child (Textarea, BasicSelect, Switch, ...) instead of rendering an Input. */
	asChild?: boolean;
	/** Called with the new text on every change. */
	onValueChange?: (value: string) => void;
}

/**
 * The control being labelled. It is an Input by default; with `asChild` it
 * passes the id, name and ARIA attributes to its child.
 *
 * NumberField, PasswordField and Autocomplete connect to the field on their
 * own, so place those directly inside {@link Field}.
 * @returns The connected control.
 */
export function FieldControl({
	asChild = false,
	onValueChange,
	className,
	children,
	...props
}: FieldControlProps) {
	const child = asChild && React.isValidElement(children) ? children : <Input />;
	return (
		<FieldPrimitive.Control
			{...props}
			data-field-control=""
			onValueChange={(next) => onValueChange?.(next)}
			className={cn(
				"aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
				className,
			)}
			render={child}
		/>
	);
}

/** Props for {@link FieldDescription}. */
export type FieldDescriptionProps = React.ComponentProps<"p">;

/**
 * Help text that screen readers read after the label.
 * @returns A paragraph referenced by the control's `aria-describedby`.
 */
export function FieldDescription({ className, ...props }: FieldDescriptionProps) {
	return (
		<FieldPrimitive.Description
			{...props}
			className={cn("text-sm text-muted-foreground", className)}
		/>
	);
}

/** A browser validity check that {@link FieldError} can be limited to. */
export type FieldErrorMatch =
	| "badInput"
	| "customError"
	| "patternMismatch"
	| "rangeOverflow"
	| "rangeUnderflow"
	| "stepMismatch"
	| "tooLong"
	| "tooShort"
	| "typeMismatch"
	| "valueMissing";

/** Props for {@link FieldError}. */
export interface FieldErrorProps extends React.ComponentProps<"div"> {
	/** Show only for this failed check, to word each problem yourself. `true` always shows it. */
	match?: FieldErrorMatch | true;
}

/**
 * The error message. It appears only while the field is invalid. Without
 * children it shows the browser's message or the one `validate` returned.
 * @returns An announced error referenced by the control, or nothing while valid.
 */
export function FieldError({ match, className, ...props }: FieldErrorProps) {
	const invalid = React.useContext(FieldInvalidContext);
	return (
		<FieldPrimitive.Error
			role="alert"
			{...props}
			match={match ?? (invalid ? true : undefined)}
			className={cn("text-sm font-medium text-destructive", className)}
		/>
	);
}
