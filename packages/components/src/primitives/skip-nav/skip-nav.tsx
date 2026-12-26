import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Id shared by {@link SkipNavLink} and {@link SkipNavTarget} when none is given. */
const SKIP_NAV_DEFAULT_ID = "skip-nav-target";

/** Props for {@link SkipNavLink}. */
export interface SkipNavLinkProps extends Omit<
	React.AnchorHTMLAttributes<HTMLAnchorElement>,
	"href"
> {
	/** Id of the element to jump to. Must match the `id` of the target. */
	targetId?: string;
	/** Ref to the link. Needs React 19. */
	ref?: React.Ref<HTMLAnchorElement>;
}

/** Props for {@link SkipNavTarget}. */
export interface SkipNavTargetProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Ref to the target element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Link that stays off screen until it is focused, then jumps past repeated
 * navigation. Make it the first focusable element on the page.
 *
 * It is parked with a transform, not `display: none`, so it stays in the tab
 * order, and showing it never moves the layout.
 * @returns An in-page anchor to the target.
 */
function SkipNavLink({
	targetId = SKIP_NAV_DEFAULT_ID,
	className,
	children = "Skip to main content",
	...props
}: SkipNavLinkProps) {
	return (
		<a
			{...props}
			href={`#${targetId}`}
			className={cn(
				"fixed start-4 top-4 z-50 inline-flex min-h-[var(--control-height-md,2.5rem)] -translate-y-[200%] items-center rounded-md border border-border bg-background px-[var(--space-4,1rem)] text-sm font-medium text-foreground shadow-md",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:bg-accent hover:text-accent-foreground hover:shadow-lg active:scale-[0.98]",
				"focus:translate-y-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				className,
			)}
		>
			{children}
		</a>
	);
}

/**
 * Where {@link SkipNavLink} lands. It accepts focus from the link but is not
 * a tab stop itself. Wrap the main content, or place it empty just before.
 * @returns A focusable-by-script `div`.
 */
function SkipNavTarget({ id = SKIP_NAV_DEFAULT_ID, className, ...props }: SkipNavTargetProps) {
	return <div tabIndex={-1} {...props} id={id} className={cn("outline-none", className)} />;
}

export { SkipNavLink, SkipNavTarget, SKIP_NAV_DEFAULT_ID };
