import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const kbdVariants = cva(
	"inline-flex items-center justify-center rounded border border-foreground/15 bg-muted font-mono font-medium text-muted-foreground shadow-sm",
	{
		variants: {
			size: {
				sm: "h-5 min-w-5 px-1 text-[0.6875rem]",
				md: "h-6 min-w-6 px-1.5 text-xs",
				lg: "h-8 min-w-8 px-2 text-sm",
			},
		},
		defaultVariants: { size: "md" },
	},
);

/** Spoken names for key symbols, which screen readers skip or misread. */
const KEY_NAMES: ReadonlyMap<string, string> = new Map([
	["⌘", "Command"],
	["⇧", "Shift"],
	["⌥", "Option"],
	["⌃", "Control"],
	["⇪", "Caps Lock"],
	["↵", "Enter"],
	["⏎", "Enter"],
	["⌫", "Backspace"],
	["⌦", "Delete"],
	["⎋", "Escape"],
	["⇥", "Tab"],
	["␣", "Space"],
	["↑", "Up arrow"],
	["↓", "Down arrow"],
	["←", "Left arrow"],
	["→", "Right arrow"],
	["+", "Plus"],
	["-", "Minus"],
	["/", "Slash"],
	["?", "Question mark"],
	[".", "Period"],
	[",", "Comma"],
]);

/** Props for {@link Kbd}. */
export interface KbdProps extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof kbdVariants> {
	/** Forwarded ref onto the `kbd` element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/**
	 * Name read by screen readers instead of the visible content. Common
	 * symbols (⌘, ⇧, ↵, arrows) already have an English name.
	 */
	label?: string;
}

/**
 * One keyboard key.
 * @returns A `kbd` element whose symbol, if any, has a spoken name.
 * @example
 * ```tsx
 * <Kbd>⌘</Kbd>
 * ```
 */
export function Kbd({ label, size, className, children, ref, ...props }: KbdProps) {
	const spoken = label ?? (typeof children === "string" ? KEY_NAMES.get(children) : undefined);
	return (
		<kbd ref={ref} className={cn(kbdVariants({ size }), className)} {...props}>
			{spoken === undefined ? (
				children
			) : (
				<>
					<span aria-hidden="true">{children}</span>
					<span className="sr-only">{spoken}</span>
				</>
			)}
		</kbd>
	);
}

/** Props for {@link KbdGroup}. */
export interface KbdGroupProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the outer `kbd` element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Visible mark between keys. Pass `null` to show none. Defaults to `+`. */
	separator?: React.ReactNode;
	/** Word read between keys by screen readers. Defaults to `plus`. */
	separatorLabel?: string;
}

/**
 * Keys pressed together, or in sequence with `separator="then"`.
 * @returns A `kbd` wrapping each {@link Kbd}, read as "Command plus K".
 * @example
 * ```tsx
 * <KbdGroup><Kbd>⌘</Kbd><Kbd>K</Kbd></KbdGroup>
 * ```
 */
export function KbdGroup({
	separator = "+",
	separatorLabel = "plus",
	className,
	children,
	ref,
	...props
}: KbdGroupProps) {
	return (
		<kbd
			ref={ref}
			className={cn("inline-flex items-center gap-1 font-sans text-xs text-muted-foreground", className)}
			{...props}
		>
			{React.Children.toArray(children).map((child, index) => (
				<React.Fragment key={index}>
					{index > 0 ? (
						<>
							{separator === null ? null : <span aria-hidden="true">{separator}</span>}
							<span className="sr-only">{` ${separatorLabel} `}</span>
						</>
					) : null}
					{child}
				</React.Fragment>
			))}
		</kbd>
	);
}
