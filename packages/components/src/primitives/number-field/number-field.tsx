"use client";

import { NumberField as NumberFieldPrimitive } from "@base-ui/react/number-field";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../input/input.js";

const stepperClasses = cn(
	"inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground",
	"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
	"hover:bg-accent hover:text-accent-foreground hover:shadow-sm",
	"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
	"active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
	"[&_svg]:size-3.5 [&_svg]:shrink-0",
);

/** Props for {@link NumberField}. */
export interface NumberFieldProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "type" | "role" | "size"
> {
	/** Controlled number, or `null` when the field is empty. */
	value?: number | null;
	/** Initial number for uncontrolled usage. */
	defaultValue?: number;
	/** Called with the parsed number on every change, or `null` when emptied. */
	onValueChange?: (value: number | null) => void;
	/** Called when an edit is finished: on blur, on a key step, or when a stepper is released. */
	onValueCommit?: (value: number | null) => void;
	/** Smallest allowed value. Home jumps to it, and typed text clamps to it on blur. */
	min?: number;
	/** Largest allowed value. End jumps to it, and typed text clamps to it on blur. */
	max?: number;
	/** Amount added or removed by the stepper buttons and the up and down arrow keys. */
	step?: number;
	/** Amount added or removed by Page Up, Page Down and Shift with an arrow key. */
	largeStep?: number;
	/** `Intl.NumberFormat` options, such as `{ style: "currency", currency: "EUR" }`. */
	formatOptions?: Intl.NumberFormatOptions;
	/** BCP 47 locale used to format and parse. Set it when rendering on a server. */
	locale?: string;
	/** Accessible name of the plus button. */
	incrementLabel?: string;
	/** Accessible name of the minus button. */
	decrementLabel?: string;
	/** Hide the stepper buttons. The keyboard steps keep working. */
	hideSteppers?: boolean;
	/** Extra classes for the outer wrapper, for example a width. */
	className?: string;
	/** Ref to the text input. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * Step by `largeStep` on Page Up and Page Down. The primitive already does that
 * for Shift + arrow, so the key is replayed as one: parsing, clamping, the
 * commit callback and field validation stay in a single place.
 * @param event - Key press on the text input.
 */
function stepByPage(event: React.KeyboardEvent<HTMLInputElement>) {
	if (event.defaultPrevented || (event.key !== "PageUp" && event.key !== "PageDown")) return;
	event.preventDefault();
	event.currentTarget.dispatchEvent(
		new KeyboardEvent("keydown", {
			key: event.key === "PageUp" ? "ArrowUp" : "ArrowDown",
			shiftKey: true,
			bubbles: true,
			cancelable: true,
		}),
	);
}

/**
 * A number input with stepper buttons, `min`/`max`/`step` and locale-aware
 * formatting. The value is a real number (or `null`), never a string. With a
 * `name`, the unformatted number is submitted with the form.
 * @example
 * ```tsx
 * <NumberField aria-label="Seats" min={1} max={50} defaultValue={5} />
 * ```
 * @returns A spinbutton input with optional decrement and increment buttons.
 */
export function NumberField({
	value,
	defaultValue,
	onValueChange,
	onValueCommit,
	min,
	max,
	step = 1,
	largeStep = 10,
	formatOptions,
	locale,
	incrementLabel = "Increase",
	decrementLabel = "Decrease",
	hideSteppers = false,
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
}: NumberFieldProps) {
	const [resetCount, setResetCount] = React.useState(0);
	const refocusRef = React.useRef(false);
	const inputRef = React.useRef<HTMLInputElement>(null);
	// Follows the element when a reset replaces it.
	const attachRef = React.useCallback(
		(node: HTMLInputElement | null) => {
			inputRef.current = node;
			if (typeof ref !== "function") {
				if (ref) ref.current = node;
				return undefined;
			}
			const cleanup = ref(node);
			if (typeof cleanup !== "function") return undefined;
			return () => {
				inputRef.current = null;
				cleanup();
			};
		},
		[ref],
	);
	const isControlled = value !== undefined;

	// The primitive ignores form resets. A new key makes it start over from the
	// default value, which also drops text that was not committed yet.
	useFormReset(inputRef, () => {
		if (isControlled) return;
		refocusRef.current = inputRef.current?.matches(":focus") ?? false;
		setResetCount((count) => count + 1);
	});
	React.useEffect(() => {
		if (!refocusRef.current) return;
		refocusRef.current = false;
		inputRef.current?.focus();
	}, [resetCount]);

	return (
		<NumberFieldPrimitive.Root
			key={resetCount}
			id={id}
			name={name}
			form={form}
			value={value}
			defaultValue={defaultValue}
			onValueChange={(next) => onValueChange?.(next)}
			onValueCommitted={(next) => onValueCommit?.(next)}
			min={min}
			max={max}
			step={step}
			largeStep={largeStep}
			format={formatOptions}
			locale={locale}
			disabled={disabled}
			readOnly={readOnly}
			required={required}
			className={cn("w-full", className)}
		>
			<NumberFieldPrimitive.Group className="relative">
				<NumberFieldPrimitive.Input
					{...props}
					ref={attachRef}
					onKeyDown={(event) => {
						onKeyDown?.(event);
						stepByPage(event);
					}}
					render={(inputProps, state) => (
						<Input
							{...inputProps}
							// The value is exposed as a spinbutton, which replaces the
							// primitive's plain textbox with a role description.
							role="spinbutton"
							aria-roledescription={undefined}
							aria-valuenow={state.value ?? undefined}
							aria-valuemin={min}
							aria-valuemax={max}
							aria-valuetext={state.inputValue || undefined}
							className={cn(
								"tabular-nums aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
								!hideSteppers && "pe-[4.25rem]",
							)}
						/>
					)}
				/>
				{hideSteppers ? null : (
					<div className="absolute inset-y-0 end-1.5 flex items-center gap-0.5">
						<NumberFieldPrimitive.Decrement aria-label={decrementLabel} className={stepperClasses}>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								aria-hidden="true"
							>
								<line x1="5" y1="12" x2="19" y2="12" />
							</svg>
						</NumberFieldPrimitive.Decrement>
						<NumberFieldPrimitive.Increment aria-label={incrementLabel} className={stepperClasses}>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								aria-hidden="true"
							>
								<line x1="5" y1="12" x2="19" y2="12" />
								<line x1="12" y1="5" x2="12" y2="19" />
							</svg>
						</NumberFieldPrimitive.Increment>
					</div>
				)}
			</NumberFieldPrimitive.Group>
		</NumberFieldPrimitive.Root>
	);
}
