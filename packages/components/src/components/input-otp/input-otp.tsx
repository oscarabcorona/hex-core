"use client";

import { OTPInput, OTPInputContext } from "input-otp";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";

/** Props for the root InputOTP component (mirrors input-otp's OTPInput). */
type InputOTPProps = React.ComponentPropsWithoutRef<typeof OTPInput>;

/** Root OTP input. Wraps input-otp's OTPInput and exposes slot context to children. */
const InputOTP = React.forwardRef<React.ComponentRef<typeof OTPInput>, InputOTPProps>(
	({ className, containerClassName, value, defaultValue, onChange, ...props }, ref) => {
		// Kept here because the library ignores form resets.
		const initialValue = String(defaultValue ?? "");
		const [internalValue, setInternalValue] = React.useState(initialValue);
		const inputRef = React.useRef<HTMLInputElement>(null);
		const attachRef = useMergedRef(inputRef, ref);
		useFormReset(inputRef, () => setInternalValue(initialValue));

		return (
			<OTPInput
				ref={attachRef}
				value={value ?? internalValue}
				onChange={(next) => {
					setInternalValue(next);
					onChange?.(next);
				}}
				containerClassName={cn(
					// A code reads left to right in every language.
					"flex items-center gap-[var(--gap-sm,0.5rem)] [direction:ltr] has-[:disabled]:opacity-50",
					containerClassName,
				)}
				className={cn(
					// High contrast mode would paint the input's transparent text over the slots.
					"forced-color-adjust-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
				{...props}
			/>
		);
	},
);
InputOTP.displayName = "InputOTP";

/** Groups slots together; place between runs of slots to add visual dividers. */
const InputOTPGroup = React.forwardRef<
	React.ComponentRef<"div">,
	React.ComponentPropsWithoutRef<"div">
>(({ className, ...props }, ref) => (
	<div ref={ref} className={cn("flex items-center", className)} {...props} />
));
InputOTPGroup.displayName = "InputOTPGroup";

interface InputOTPSlotProps extends React.ComponentPropsWithoutRef<"div"> {
	/** Index of the slot in the underlying OTP value. */
	index: number;
}

/** A single character slot. Reads its state from OTPInputContext. */
const InputOTPSlot = React.forwardRef<HTMLDivElement, InputOTPSlotProps>(
	({ index, className, ...props }, ref) => {
		const inputOTPContext = React.useContext(OTPInputContext);
		const slot = inputOTPContext.slots[index];
		const char = slot?.char ?? null;
		const hasFakeCaret = slot?.hasFakeCaret ?? false;
		const isActive = slot?.isActive ?? false;

		return (
			<div
				ref={ref}
				className={cn(
					"relative flex h-[var(--control-height-md,2.5rem)] w-[var(--control-height-md,2.5rem)] items-center justify-center border-y border-r border-input text-sm transition-all duration-[var(--duration-normal,200ms)] ease-out",
					"inset-ring-1 inset-ring-foreground/[0.06]",
					"first:rounded-l-md first:border-l last:rounded-r-md",
					isActive &&
						"z-10 ring-2 ring-ring ring-offset-2 ring-offset-background forced-colors:[outline:2px_solid_CanvasText]",
					className,
				)}
				{...props}
			>
				{char ??
					(slot?.placeholderChar ? (
						<span className="text-muted-foreground">{slot.placeholderChar}</span>
					) : null)}
				{hasFakeCaret && (
					<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
						<div className="h-4 w-px animate-pulse bg-foreground duration-1000" />
					</div>
				)}
			</div>
		);
	},
);
InputOTPSlot.displayName = "InputOTPSlot";

/** Visual separator between slot groups (a bullet by default). */
const InputOTPSeparator = React.forwardRef<
	React.ComponentRef<"div">,
	React.ComponentPropsWithoutRef<"div">
>(({ ...props }, ref) => (
	<div ref={ref} role="separator" {...props}>
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="currentColor"
			className="h-2 w-2 text-muted-foreground"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="6" />
		</svg>
	</div>
));
InputOTPSeparator.displayName = "InputOTPSeparator";

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator };
export type { InputOTPProps };
