"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";

/** Props for the Popconfirm component. */
export interface PopconfirmProps {
	/** The trigger: one focusable element that accepts a ref, usually a Button. */
	children: React.ReactElement;
	/** The question, such as "Archive this project?". */
	title: React.ReactNode;
	/** What happens on confirm. */
	description?: React.ReactNode;
	/** Text of the confirm button. Name the action instead of "OK". */
	confirmLabel?: string;
	/** Text of the cancel button. */
	cancelLabel?: string;
	/** Look of the confirm button. */
	variant?: "default" | "destructive";
	/**
	 * Runs on confirm. Return a promise to show a pending state until it settles.
	 * The popover closes on success and stays open with `errorMessage` on failure.
	 */
	onConfirm: () => void | Promise<unknown>;
	/** Runs when the user cancels with the button, Escape or a click outside. */
	onCancel?: () => void;
	/** Receives what `onConfirm` threw or rejected with. */
	onError?: (error: unknown) => void;
	/** Shown when `onConfirm` fails. */
	errorMessage?: React.ReactNode;
	/** Controlled open state. */
	open?: boolean;
	/** Starting open state when uncontrolled. */
	defaultOpen?: boolean;
	/** Called when the popover opens or closes. */
	onOpenChange?: (open: boolean) => void;
	/** Preferred side of the trigger. */
	side?: "top" | "right" | "bottom" | "left";
	/** Alignment along that side. */
	align?: "start" | "center" | "end";
	/** Extra class names on the popover panel. */
	className?: string;
	/** Ref to the popover panel. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Small confirmation anchored to the button that asked for it.
 *
 * Focus starts on Cancel and returns to the trigger on close. While `onConfirm`
 * is pending the popover cannot be dismissed or confirmed twice.
 * @returns The trigger with its confirmation popover.
 * @example
 * ```tsx
 * <Popconfirm title="Archive this project?" confirmLabel="Archive" onConfirm={archive}>
 *   <Button variant="outline">Archive</Button>
 * </Popconfirm>
 * ```
 */
function Popconfirm({
	children,
	title,
	description,
	confirmLabel = "Confirm",
	cancelLabel = "Cancel",
	variant = "default",
	onConfirm,
	onCancel,
	onError,
	errorMessage = "That did not work. Try again.",
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	side = "top",
	align = "center",
	className,
	ref,
}: PopconfirmProps) {
	const [innerOpen, setInnerOpen] = React.useState(defaultOpen);
	const [pending, setPending] = React.useState(false);
	const [failed, setFailed] = React.useState(false);
	const open = openProp ?? innerOpen;
	// A parent can close it too, so an old error must not wait for the next opening.
	if (!open && failed) setFailed(false);
	const titleId = React.useId();
	const descriptionId = React.useId();

	const changeOpen = (next: boolean) => {
		setFailed(false);
		setInnerOpen(next);
		onOpenChange?.(next);
	};
	const cancel = () => {
		if (pending) return;
		changeOpen(false);
		onCancel?.();
	};
	const confirm = async () => {
		if (pending) return;
		setFailed(false);
		try {
			const result = onConfirm();
			if (result) {
				setPending(true);
				await result;
			}
			changeOpen(false);
		} catch (error) {
			setFailed(true);
			onError?.(error);
		} finally {
			setPending(false);
		}
	};

	return (
		<Popover open={open} onOpenChange={(next) => (next ? changeOpen(true) : cancel())}>
			<PopoverTrigger asChild>{children}</PopoverTrigger>
			<PopoverContent
				ref={ref}
				side={side}
				align={align}
				// Half of what max-width leaves, so it never touches the screen edge.
				collisionPadding={8}
				aria-labelledby={titleId}
				aria-describedby={description ? descriptionId : undefined}
				aria-busy={pending || undefined}
				className={cn("w-72 max-w-[calc(100vw-1rem)]", className)}
			>
				<p id={titleId} className="text-sm font-semibold">
					{title}
				</p>
				{description ? (
					<p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
						{description}
					</p>
				) : null}
				{failed ? (
					<p role="alert" className="mt-[var(--space-2,0.5rem)] text-sm text-destructive">
						{errorMessage}
					</p>
				) : null}
				{/* aria-disabled instead of disabled: a disabled button would drop focus. */}
				<div className="mt-[var(--space-4,1rem)] flex justify-end gap-[var(--gap-sm,0.5rem)]">
					<Button
						variant="outline"
						size="sm"
						aria-disabled={pending || undefined}
						onClick={cancel}
						className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
					>
						{cancelLabel}
					</Button>
					<Button
						variant={variant}
						size="sm"
						aria-disabled={pending || undefined}
						aria-busy={pending || undefined}
						onClick={confirm}
						className="aria-disabled:cursor-wait"
					>
						{pending ? (
							<span
								aria-hidden="true"
								className="size-3.5 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-none"
							/>
						) : null}
						{confirmLabel}
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}

export { Popconfirm };
