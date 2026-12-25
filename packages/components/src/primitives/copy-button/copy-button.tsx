"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button, type ButtonProps } from "../button/button.js";

/** Outcome of the most recent copy, `idle` before the first one and after the reset delay. */
export type CopyButtonState = "idle" | "copied" | "error";

/** Props for {@link CopyButton}. */
export interface CopyButtonProps
	extends Omit<ButtonProps, "value" | "asChild" | "loading" | "onCopy" | "ref"> {
	/** Forwarded ref onto the button element. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Text written to the clipboard. */
	value: string;
	/** Accessible name while the button shows only an icon. Ignored when `children` is set. */
	label?: string;
	/** Message announced to screen readers after a successful copy. */
	copiedMessage?: string;
	/** Message announced to screen readers when the browser refuses the copy. */
	errorMessage?: string;
	/** Milliseconds the copied or failed state stays visible. */
	resetDelay?: number;
	/** Called with the text after it reaches the clipboard. */
	onCopied?: (value: string) => void;
	/** Called with the reason when the copy fails, for example on a page not served over HTTPS. */
	onCopyError?: (error: unknown) => void;
	/** Visible text beside the icon. Without it the button is icon-only. */
	children?: React.ReactNode;
}

interface CopyResult {
	state: CopyButtonState;
	/** Counts attempts, so a repeated copy re-announces and restarts the timer. */
	attempt: number;
}

const GLYPHS = {
	idle: (
		<>
			<rect x="9" y="9" width="12" height="12" rx="2" />
			<path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
		</>
	),
	copied: <path d="m5 12.5 4.5 4.5L19 7.5" />,
	error: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7.5v5M12 16v.01" />
		</>
	),
} as const;

/**
 * Button that copies a string and confirms the result with an icon change and
 * a screen-reader announcement. The accessible name stays constant, so voice
 * control and focus are not disturbed by the state change.
 * @example
 * ```tsx
 * <CopyButton value="pnpm add @hex-core/components" label="Copy install command" />
 * ```
 * @returns The button followed by a visually hidden live region.
 */
function CopyButton({
	value,
	label = "Copy",
	copiedMessage = "Copied to clipboard",
	errorMessage = "Copy failed",
	resetDelay = 2000,
	onCopied,
	onCopyError,
	onClick,
	children,
	className,
	variant = "ghost",
	size,
	ref,
	...props
}: CopyButtonProps) {
	const [result, setResult] = React.useState<CopyResult>({ state: "idle", attempt: 0 });
	const attemptRef = React.useRef(0);

	React.useEffect(() => {
		if (result.state === "idle") return;
		const timer = setTimeout(
			() => setResult((current) => ({ ...current, state: "idle" })),
			resetDelay,
		);
		return () => clearTimeout(timer);
	}, [result, resetDelay]);

	/**
	 * Copy the value, ignoring the outcome if a newer click has started since.
	 * @param event - The click, which a consumer handler may cancel
	 */
	async function handleClick(event: React.MouseEvent<HTMLButtonElement>): Promise<void> {
		onClick?.(event);
		if (event.defaultPrevented) return;
		attemptRef.current += 1;
		const attempt = attemptRef.current;
		let failure: { error: unknown } | null = null;
		try {
			// `navigator.clipboard` is missing on insecure origins; the resulting
			// TypeError is a copy failure like any other.
			await navigator.clipboard.writeText(value);
		} catch (error) {
			failure = { error };
		}
		if (attempt === attemptRef.current) {
			setResult({ state: failure ? "error" : "copied", attempt });
		}
		if (failure) onCopyError?.(failure.error);
		else onCopied?.(value);
	}

	const hasText = children !== undefined && children !== null && children !== false;

	return (
		<>
			<Button
				ref={ref}
				type="button"
				variant={variant}
				size={size ?? (hasText ? "default" : "icon")}
				aria-label={hasText ? undefined : label}
				data-state={result.state}
				className={cn("motion-reduce:transition-none", className)}
				{...props}
				onClick={handleClick}
			>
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
					{GLYPHS[result.state]}
				</svg>
				{children}
			</Button>
			<span role="status" className="sr-only">
				{result.state === "idle" ? null : (
					<span key={result.attempt}>
						{result.state === "copied" ? copiedMessage : errorMessage}
					</span>
				)}
			</span>
		</>
	);
}

export { CopyButton };
