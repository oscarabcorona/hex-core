"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "../dropdown-menu/dropdown-menu.js";

const floatingActionButtonVariants = cva(
	"rounded-full shadow-lg hover:shadow-xl motion-reduce:transition-none [&_svg]:size-5",
	{
		variants: {
			position: {
				"bottom-end": "fixed bottom-6 end-6 z-40",
				"bottom-start": "fixed bottom-6 start-6 z-40",
				static: "",
			},
			size: {
				default: "h-14 min-w-14 px-[var(--space-4,1rem)]",
				sm: "h-10 min-w-10 px-[var(--space-2,0.5rem)]",
			},
		},
		defaultVariants: { position: "bottom-end", size: "default" },
	},
);

/** Props for {@link FloatingActionButton}. */
export interface FloatingActionButtonProps
	extends
		React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof floatingActionButtonVariants> {
	/** Icon shown in the button. */
	icon: React.ReactNode;
	/** Name of the action. It is the accessible name, and the text when `extended`. */
	label: string;
	/** Show the label next to the icon. */
	extended?: boolean;
	/** Ref to the button. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
}

/** Props for {@link FloatingActionMenu}. */
export interface FloatingActionMenuProps extends Omit<
	FloatingActionButtonProps,
	"children" | "type"
> {
	/** The menu's {@link FloatingActionMenuItem} entries. */
	children: React.ReactNode;
	/** Open state, when controlled. */
	open?: boolean;
	/** Whether the menu starts open. */
	defaultOpen?: boolean;
	/** Called when the menu opens or closes. */
	onOpenChange?: (open: boolean) => void;
}

/** Props for {@link FloatingActionMenuItem}. */
export interface FloatingActionMenuItemProps {
	/** Icon shown beside the label. */
	icon?: React.ReactNode;
	/** Visible label of the action. */
	children: React.ReactNode;
	/** Called when the action is chosen by click, Enter or Space. */
	onSelect?: () => void;
	/** Whether the action is unavailable. */
	disabled?: boolean;
	/** Extra class names on the item. */
	className?: string;
	/** Ref to the item. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * What both floating buttons show.
 * @returns The icon, and the label when `extended`.
 */
function FloatingActionButtonContent({
	icon,
	label,
	extended,
}: Pick<FloatingActionButtonProps, "icon" | "label" | "extended">) {
	return (
		<>
			<span aria-hidden="true" className="inline-flex">
				{icon}
			</span>
			{extended && <span>{label}</span>}
		</>
	);
}

/**
 * Round button for a screen's main action, pinned to a corner of the window.
 * @returns A button named by `label`.
 */
function FloatingActionButton({
	icon,
	label,
	extended = false,
	position,
	size,
	className,
	type = "button",
	...props
}: FloatingActionButtonProps) {
	return (
		<Button
			{...props}
			type={type}
			aria-label={extended ? undefined : label}
			className={cn(floatingActionButtonVariants({ position, size }), className)}
		>
			<FloatingActionButtonContent icon={icon} label={label} extended={extended} />
		</Button>
	);
}

/**
 * Floating button that opens a short stack of labelled actions (a speed
 * dial). It is a menu button: arrow keys move, Enter chooses, Escape closes
 * and returns focus.
 * @example
 * ```tsx
 * <FloatingActionMenu icon={<Plus />} label="Create">
 *   <FloatingActionMenuItem icon={<File />} onSelect={newFile}>File</FloatingActionMenuItem>
 * </FloatingActionMenu>
 * ```
 * @returns A menu button and its menu.
 */
function FloatingActionMenu({
	children,
	open,
	defaultOpen,
	onOpenChange,
	icon,
	label,
	extended = false,
	position,
	size,
	className,
	ref,
	...props
}: FloatingActionMenuProps) {
	return (
		<DropdownMenu open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
			<DropdownMenuTrigger asChild ref={ref}>
				{/* Not FloatingActionButton: on React 18 a function component drops the trigger's ref. */}
				<Button
					{...props}
					type="button"
					aria-label={extended ? undefined : label}
					className={cn(
						floatingActionButtonVariants({ position, size }),
						"[&[data-state=open]_svg]:rotate-45 [&_svg]:transition-transform motion-reduce:[&_svg]:transition-none",
						className,
					)}
				>
					<FloatingActionButtonContent icon={icon} label={label} extended={extended} />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				side="top"
				align={position === "bottom-start" ? "start" : "end"}
				sideOffset={12}
				className="flex flex-col gap-[var(--gap-sm,0.5rem)] overflow-visible border-0 bg-transparent p-0 shadow-none motion-reduce:animate-none"
			>
				{children}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/**
 * One action in a {@link FloatingActionMenu}.
 * @returns A menu item with an icon and a visible label.
 */
function FloatingActionMenuItem({
	icon,
	children,
	onSelect,
	disabled,
	className,
	ref,
}: FloatingActionMenuItemProps) {
	return (
		<DropdownMenuItem
			ref={ref}
			disabled={disabled}
			onSelect={() => onSelect?.()}
			className={cn(
				"min-h-10 rounded-full border border-foreground/[0.08] bg-popover px-[var(--space-4,1rem)] text-popover-foreground shadow-md",
				"focus:ring-2 focus:ring-ring active:scale-[0.98] motion-reduce:transition-none [&_svg]:size-4",
				className,
			)}
		>
			{icon !== undefined && (
				<span aria-hidden="true" className="inline-flex">
					{icon}
				</span>
			)}
			{children}
		</DropdownMenuItem>
	);
}

export { FloatingActionButton, FloatingActionMenu, FloatingActionMenuItem };
