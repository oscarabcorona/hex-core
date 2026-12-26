"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button, type ButtonProps } from "../../primitives/button/button.js";
import { Input } from "../../primitives/input/input.js";
import { Textarea } from "../../primitives/textarea/textarea.js";

/** Props for {@link InputGroup}. */
export type InputGroupProps = React.ComponentProps<"div">;

/**
 * Joins an input with text, icons or buttons inside one border. The whole
 * group shows the focus ring and the invalid state of its input.
 * @example
 * ```tsx
 * <InputGroup>
 *   <InputGroupAddon>https://</InputGroupAddon>
 *   <InputGroupInput aria-label="Site address" />
 * </InputGroup>
 * ```
 * @returns The bordered group.
 */
export function InputGroup({ className, ...props }: InputGroupProps) {
	return (
		<div
			role="group"
			{...props}
			data-input-group=""
			className={cn(
				"flex w-full flex-wrap items-center rounded-md border border-input bg-background text-sm",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"shadow-xs",
				"hover:border-ring/80 hover:shadow-sm",
				"has-[[data-input-group-control]:focus-visible]:border-ring/80 has-[[data-input-group-control]:focus-visible]:shadow-sm",
				"has-[[data-input-group-control]:focus-visible]:ring-2 has-[[data-input-group-control]:focus-visible]:ring-ring has-[[data-input-group-control]:focus-visible]:ring-offset-2",
				"has-[[data-input-group-control][aria-invalid=true]]:border-destructive has-[[data-input-group-control][aria-invalid=true]:focus-visible]:ring-destructive",
				"has-[[data-input-group-control]:disabled]:cursor-not-allowed has-[[data-input-group-control]:disabled]:opacity-50",
				className,
			)}
		/>
	);
}

// The group draws the border and shadow, so the control gives up its own. An
// `Input` added by an earlier release also has an inner ring.
const controlClasses = cn(
	"min-w-0 flex-1 border-0 bg-transparent shadow-none inset-ring-0",
	"hover:shadow-none focus-visible:shadow-none focus-visible:ring-0 focus-visible:ring-offset-0",
	"disabled:opacity-100",
);

/**
 * Classes of the group's text input. Put them on an Input together with
 * `data-input-group-control` when it needs a `ref`: React 18 does not pass one
 * through {@link InputGroupInput}.
 */
export const inputGroupInputClasses = cn(
	controlClasses,
	// Leave room for the group's border, so it lines up with a plain Input.
	"h-[calc(var(--control-height-md,2.5rem)-2px)]",
);

/** Props for {@link InputGroupInput}. */
export type InputGroupInputProps = React.ComponentProps<"input">;

/**
 * The group's text input.
 * @returns An Input without a border of its own.
 */
export function InputGroupInput({ className, ...props }: InputGroupInputProps) {
	return (
		<Input
			{...props}
			data-input-group-control=""
			className={cn(inputGroupInputClasses, className)}
		/>
	);
}

/** Props for {@link InputGroupTextarea}. */
export type InputGroupTextareaProps = React.ComponentProps<"textarea">;

/**
 * The group's multi-line input. Pair it with a `block-start` or `block-end`
 * addon to put a toolbar above or below the text.
 * @returns A Textarea without a border of its own.
 */
export function InputGroupTextarea({ className, ...props }: InputGroupTextareaProps) {
	return (
		<Textarea
			{...props}
			data-input-group-control=""
			className={cn(controlClasses, "resize-none", className)}
		/>
	);
}

const addonVariants = cva(
	[
		"flex shrink-0 cursor-text select-none items-center gap-[var(--gap-sm,0.5rem)] text-muted-foreground",
		"[&_svg]:size-4 [&_svg]:shrink-0",
	].join(" "),
	{
		variants: {
			align: {
				start: "-order-1 ps-[var(--space-3,0.75rem)] has-[>button]:ps-1.5",
				end: "order-1 pe-[var(--space-3,0.75rem)] has-[>button]:pe-1.5",
				"block-start":
					"-order-1 w-full px-[var(--space-3,0.75rem)] pt-[var(--space-2,0.5rem)] has-[>button]:px-1.5",
				"block-end":
					"order-1 w-full px-[var(--space-3,0.75rem)] pb-[var(--space-2,0.5rem)] has-[>button]:px-1.5",
			},
		},
		defaultVariants: { align: "start" },
	},
);

/** Props for {@link InputGroupAddon}. */
export interface InputGroupAddonProps
	extends React.ComponentProps<"div">, VariantProps<typeof addonVariants> {
	/** Side of the input: `start`, `end`, or a full row above or below it. */
	align?: "start" | "end" | "block-start" | "block-end";
}

/**
 * Holds text, icons or buttons beside the input. Clicking its empty space
 * focuses the input, as clicking inside a normal input would.
 * @returns The addon container.
 */
export function InputGroupAddon({
	align = "start",
	className,
	onClick,
	...props
}: InputGroupAddonProps) {
	return (
		<div
			{...props}
			onClick={(event) => {
				onClick?.(event);
				if (event.defaultPrevented || !(event.target instanceof Element)) return;
				if (event.target.closest("button, a, input, select, textarea, label")) return;
				const control = event.currentTarget
					.closest("[data-input-group]")
					?.querySelector("[data-input-group-control]");
				if (control instanceof HTMLElement) control.focus();
			}}
			className={cn(addonVariants({ align }), className)}
		/>
	);
}

/** Props for {@link InputGroupText}. */
export type InputGroupTextProps = React.ComponentProps<"span">;

/**
 * Plain text in an addon, such as a unit. Give it an `id` and point the
 * input's `aria-describedby` at it when the text matters.
 * @returns A muted span.
 */
export function InputGroupText({ className, ...props }: InputGroupTextProps) {
	return <span {...props} className={cn("text-sm text-muted-foreground", className)} />;
}

/** Props for {@link InputGroupButton}. */
export interface InputGroupButtonProps extends ButtonProps {
	/** Ref to the button. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
}

/**
 * A Button sized to fit inside the group. It never submits a form unless
 * `type="submit"` is set.
 * @returns A compact button.
 */
export function InputGroupButton({
	variant = "ghost",
	type = "button",
	className,
	...props
}: InputGroupButtonProps) {
	return (
		<Button
			{...props}
			type={type}
			variant={variant}
			className={cn("h-7 min-w-7 rounded-sm px-2 text-xs [&_svg]:size-3.5", className)}
		/>
	);
}
