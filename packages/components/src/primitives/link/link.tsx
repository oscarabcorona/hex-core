import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { safeUrl } from "../../lib/safe-url.js";
import { cn } from "../../lib/utils.js";

const linkVariants = cva(
	[
		"rounded-sm underline-offset-4 transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
		"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
	].join(" "),
	{
		variants: {
			variant: {
				default: "font-medium text-primary underline decoration-primary/40 hover:decoration-primary",
				subtle: "text-inherit no-underline hover:underline",
				muted: "text-muted-foreground underline decoration-muted-foreground/40 hover:text-foreground",
			},
		},
		defaultVariants: { variant: "default" },
	},
);

/** What a router link must accept to stand in for the anchor. */
interface LinkChildProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
	ref?: React.Ref<HTMLAnchorElement>;
	/** Some routers take a location object here, so only strings are checked. */
	href?: unknown;
}

/** Props for {@link Link}. */
export interface LinkProps
	extends React.AnchorHTMLAttributes<HTMLAnchorElement>,
		VariantProps<typeof linkVariants> {
	/** Forwarded ref onto the anchor. Needs React 19. */
	ref?: React.Ref<HTMLAnchorElement>;
	/** Destination. Unsafe schemes such as `javascript:` are dropped. */
	href?: string;
	/** Open in a new tab, with an icon and a spoken notice. */
	external?: boolean;
	/** Notice read after the text of a link that opens a new tab. */
	newTabLabel?: string;
	/**
	 * Render the single child element (a router's link) as the link. It must
	 * accept `className`, `ref` and anchor attributes.
	 */
	asChild?: boolean;
}

/**
 * Arrow leaving a box: the usual mark for a link that opens elsewhere.
 * @returns A decorative icon
 */
function ExternalIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className="ms-1 inline-block size-[0.85em] align-[-0.05em] rtl:-scale-x-100"
		>
			<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
		</svg>
	);
}

/**
 * A styled text link. Works as a plain anchor, or styles any router's link
 * through `asChild`.
 *
 * An `href` that `safeUrl` rejects leaves an anchor with no destination, so
 * the text stays readable and nothing runs on click.
 * @returns An anchor, or the child element with the link's attributes.
 * @example
 * ```tsx
 * <Link asChild><RouterLink href="/docs">Docs</RouterLink></Link>
 * ```
 */
export function Link({
	href,
	external = false,
	newTabLabel = "(opens in new tab)",
	asChild = false,
	variant,
	target,
	rel,
	className,
	children,
	ref,
	...props
}: LinkProps) {
	const child = asChild && React.isValidElement<LinkChildProps>(children) ? children : null;
	const destination = href ?? child?.props.href;
	const safeHref = typeof destination === "string" ? safeUrl(destination) : undefined;
	const blocked = typeof destination === "string" && safeHref === undefined;

	const requestedTarget = target ?? child?.props.target;
	const newTab = external || requestedTarget === "_blank";
	const requestedRel = rel ?? child?.props.rel;
	const finalRel = newTab
		? [...new Set(["noopener", "noreferrer", ...(requestedRel?.split(/\s+/) ?? [])])].join(" ").trim()
		: requestedRel;

	const shared = {
		...props,
		target: newTab ? "_blank" : requestedTarget,
		rel: finalRel,
		className: cn(linkVariants({ variant }), child?.props.className, className),
	};
	const content = (
		<>
			{child ? child.props.children : children}
			{newTab ? (
				<>
					<ExternalIcon />
					<span className="sr-only">{` ${newTabLabel}`}</span>
				</>
			) : null}
		</>
	);

	// A router link given no destination throws, so a blocked one becomes a plain anchor.
	if (child && !blocked) {
		return React.cloneElement(
			child,
			{ ...shared, ...(safeHref === undefined ? {} : { href: safeHref }), ...(ref ? { ref } : {}) },
			content,
		);
	}
	return (
		<a ref={ref} href={safeHref} {...shared}>
			{content}
		</a>
	);
}
