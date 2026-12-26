import * as React from "react";
import { fieldTextSize } from "../../_shared/field-text-size.js";
import { cn } from "../../lib/utils.js";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
	({ className, type, ...props }, ref) => {
		return (
			<input
				type={type}
				className={cn(
					"flex h-[var(--control-height-md,2.5rem)] w-full rounded-md border border-input bg-background px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]",
					fieldTextSize(className),
					"transition-all duration-[var(--duration-normal,200ms)] ease-out",
					// One edge: the border. A ring inside it reads as a second stroke.
					"shadow-xs",
					"file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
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
Input.displayName = "Input";

export { Input };
