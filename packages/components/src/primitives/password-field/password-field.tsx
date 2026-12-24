"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";
import { Input } from "../input/input.js";

/** Props for {@link PasswordField}. */
export interface PasswordFieldProps extends Omit<
	React.ComponentProps<"input">,
	"value" | "defaultValue" | "type" | "size" | "autoComplete"
> {
	/** Controlled password text. */
	value?: string;
	/** Initial password text for uncontrolled usage. */
	defaultValue?: string;
	/** Called with the new text on every change. */
	onValueChange?: (value: string) => void;
	/**
	 * What a password manager should do: `"current-password"` to sign in,
	 * `"new-password"` to sign up or change it.
	 */
	autoComplete?: "current-password" | "new-password" | "one-time-code" | "off";
	/** Controlled visibility of the text. */
	revealed?: boolean;
	/** Initial visibility for uncontrolled usage. */
	defaultRevealed?: boolean;
	/** Called when the text is shown or hidden, including the automatic hide on submit. */
	onRevealedChange?: (revealed: boolean) => void;
	/**
	 * Accessible name of the toggle. Keep it the same in both states: the
	 * pressed state already says whether the password is shown.
	 */
	toggleLabel?: string;
	/** Strength meter or rules, shown under the input and announced as they change. */
	strength?: React.ReactNode;
	/** Extra classes for the outer wrapper, for example a width. */
	className?: string;
	/** Ref to the input. Needs React 19. */
	ref?: React.Ref<HTMLInputElement>;
}

/**
 * A password input with a show and hide toggle. It hides the text again when
 * the form is submitted, and turns autofill off while the text is visible so
 * the browser does not store it as plain text.
 * @example
 * ```tsx
 * <PasswordField aria-label="Password" autoComplete="current-password" name="password" />
 * ```
 * @returns A password input, its toggle and the optional strength content.
 */
export function PasswordField({
	value,
	defaultValue,
	onValueChange,
	autoComplete = "current-password",
	revealed,
	defaultRevealed = false,
	onRevealedChange,
	toggleLabel = "Show password",
	strength,
	disabled,
	className,
	"aria-describedby": describedBy,
	ref,
	...props
}: PasswordFieldProps) {
	const strengthId = React.useId();
	const [internalRevealed, setInternalRevealed] = React.useState(defaultRevealed);
	const inputRef = React.useRef<HTMLInputElement>(null);
	React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
		ref,
		() => inputRef.current,
		[],
	);
	// The browser resets the text itself; only the visibility lives in React.
	useFormReset(inputRef, () => setInternalRevealed(defaultRevealed));
	const isRevealed = revealed ?? internalRevealed;
	const hasStrength = strength !== undefined && strength !== null && strength !== false;
	const description = [describedBy, hasStrength ? strengthId : undefined].filter(Boolean).join(" ");

	const setRevealed = (next: boolean) => {
		setInternalRevealed(next);
		onRevealedChange?.(next);
	};

	React.useEffect(() => {
		if (!isRevealed) return;
		const hideOnSubmit = (event: SubmitEvent) => {
			const form = inputRef.current?.form;
			if (!form || event.target !== form) return;
			setInternalRevealed(false);
			onRevealedChange?.(false);
		};
		// Capture on the document sees the submit even when a form handler stops it.
		document.addEventListener("submit", hideOnSubmit, true);
		return () => document.removeEventListener("submit", hideOnSubmit, true);
	}, [isRevealed, onRevealedChange]);

	return (
		<div className={cn("grid w-full gap-[var(--space-2,0.5rem)]", className)}>
			<div className="relative">
				<InputPrimitive
					autoCapitalize="off"
					autoCorrect="off"
					spellCheck={false}
					{...props}
					ref={inputRef}
					value={value}
					defaultValue={defaultValue}
					onValueChange={(next) => onValueChange?.(next)}
					type={isRevealed ? "text" : "password"}
					// Visible text must not be saved to the browser's autofill history.
					autoComplete={isRevealed ? "off" : autoComplete}
					disabled={disabled}
					aria-describedby={description || undefined}
					render={
						<Input
							className={cn(
								"pe-10 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive",
								// Edge draws its own reveal button, which would double ours.
								"[&::-ms-reveal]:hidden",
							)}
						/>
					}
				/>
				<button
					type="button"
					aria-label={toggleLabel}
					aria-pressed={isRevealed}
					disabled={disabled}
					// Keep the caret in the input when the toggle is pressed with a pointer.
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => setRevealed(!isRevealed)}
					className={cn(
						"group absolute inset-y-0 end-1.5 my-auto inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground",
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
						strokeLinejoin="round"
						className="size-4"
						aria-hidden="true"
					>
						<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
						<circle cx="12" cy="12" r="3" />
						<line x1="3" y1="3" x2="21" y2="21" className="hidden group-aria-pressed:block" />
					</svg>
				</button>
			</div>
			{hasStrength ? (
				<div id={strengthId} aria-live="polite" className="text-xs text-muted-foreground">
					{strength}
				</div>
			) : null}
		</div>
	);
}
