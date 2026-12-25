"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { type ButtonVariantsProps, buttonVariants } from "./button-variants.js";

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		ButtonVariantsProps {
	asChild?: boolean;
	loading?: boolean;
}

/**
 * What `disabled` does for a button, for a child that has no such attribute,
 * like a link. The capture phase stops the child's own click handler too.
 */
const BLOCKED_CHILD = {
	"aria-disabled": true,
	tabIndex: -1,
	onClickCapture: (event: React.MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
	},
} as const;

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	(
		{ className, variant, size, asChild = false, loading = false, children, disabled, ...props },
		ref,
	) => {
		// A conditional child can be empty, and Slottable throws without an element.
		if (asChild && !children) return null;
		const Comp = asChild ? Slot : "button";
		const inactive = disabled || loading;
		return (
			<Comp
				className={cn(
					buttonVariants({ variant, size, className }),
					asChild && inactive && "pointer-events-none opacity-50",
				)}
				ref={ref}
				disabled={inactive}
				aria-busy={loading || undefined}
				{...props}
				{...(asChild && inactive && BLOCKED_CHILD)}
			>
				{loading ? (
					<svg
						className="h-4 w-4 motion-safe:animate-spin"
						xmlns="http://www.w3.org/2000/svg"
						fill="none"
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<circle
							className="opacity-25"
							cx="12"
							cy="12"
							r="10"
							stroke="currentColor"
							strokeWidth="4"
						/>
						<path
							className="opacity-75"
							fill="currentColor"
							d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
						/>
					</svg>
				) : null}
				<Slottable>{children}</Slottable>
			</Comp>
		);
	},
);
Button.displayName = "Button";

export { Button, buttonVariants };
