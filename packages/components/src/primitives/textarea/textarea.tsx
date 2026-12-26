import * as React from "react";
import { fieldTextSize } from "../../_shared/field-text-size.js";
import { cn } from "../../lib/utils.js";

/**
 * A styled multi-line text input with smooth focus transitions and shadow effects.
 * Extends the native HTML textarea element with Hex Core styling.
 */
export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
	({ className, ...props }, ref) => {
		return (
			<textarea
				className={cn(
					"flex min-h-[80px] w-full rounded-md border border-input bg-background px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]",
					fieldTextSize(className),
					"transition-all duration-[var(--duration-normal,200ms)] ease-out",
					"shadow-xs",
					"placeholder:text-muted-foreground",
					"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
					"focus-visible:shadow-sm focus-visible:border-ring/80",
					"hover:border-ring/80 hover:shadow-sm",
					"aria-[invalid=true]:border-destructive",
					"disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
				ref={ref}
				{...props}
			/>
		);
	},
);
Textarea.displayName = "Textarea";

export { Textarea };
