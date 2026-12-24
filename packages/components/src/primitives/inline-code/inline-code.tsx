import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link InlineCode}. */
export interface InlineCodeProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the `code` element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
}

/**
 * A short piece of code inside a sentence. Sized relative to the text around
 * it, and long identifiers wrap instead of overflowing.
 * @returns A `code` element.
 */
export function InlineCode({ className, ref, ...props }: InlineCodeProps) {
	return (
		<code
			ref={ref}
			className={cn(
				"rounded border border-foreground/10 bg-muted box-decoration-clone px-[0.35em] py-[0.15em]",
				"font-mono text-[0.875em] font-medium text-foreground [overflow-wrap:anywhere]",
				className,
			)}
			{...props}
		/>
	);
}
