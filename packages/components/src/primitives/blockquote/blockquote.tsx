import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { safeUrl } from "../../lib/safe-url.js";
import { cn } from "../../lib/utils.js";

const blockquoteVariants = cva("m-0 text-foreground", {
	variants: {
		variant: {
			default: "border-s-4 border-border ps-[var(--space-4,1rem)] text-base leading-7",
			pull: "text-balance text-center text-2xl font-medium leading-9 tracking-tight",
		},
	},
	defaultVariants: { variant: "default" },
});

/** Props for {@link Blockquote}. */
export interface BlockquoteProps
	extends React.HTMLAttributes<HTMLElement>,
		VariantProps<typeof blockquoteVariants> {
	/** Forwarded ref onto the `figure` element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** URL the quote was taken from. Also links `source` when both are given. */
	cite?: string;
	/** Who said it: a person or an organization. */
	attribution?: React.ReactNode;
	/** Title of the work quoted: a book, article or talk. */
	source?: React.ReactNode;
}

/**
 * A quotation with an optional speaker and source.
 *
 * The caption sits outside the `blockquote` element, because everything
 * inside it is defined as the quoted words.
 * @returns A `figure` holding the quote and its caption.
 */
export function Blockquote({
	cite,
	attribution,
	source,
	variant,
	className,
	children,
	ref,
	...props
}: BlockquoteProps) {
	const url = safeUrl(cite);
	const hasCaption = Boolean(attribution) || Boolean(source);
	return (
		<figure ref={ref} className={cn(blockquoteVariants({ variant }), className)} {...props}>
			<blockquote cite={url} className="m-0">
				{children}
			</blockquote>
			{hasCaption ? (
				<figcaption className="mt-[var(--space-3,0.75rem)] text-sm font-normal leading-6 tracking-normal text-muted-foreground">
					{attribution ? <span className="font-medium text-foreground">{attribution}</span> : null}
					{attribution && source ? ", " : null}
					{source ? (
						<cite>
							{url ? (
								<a
									href={url}
									className="rounded-sm underline underline-offset-4 transition-all duration-[var(--duration-normal,200ms)] ease-out hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
								>
									{source}
								</a>
							) : (
								source
							)}
						</cite>
					) : null}
				</figcaption>
			) : null}
		</figure>
	);
}
