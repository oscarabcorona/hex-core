"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { buttonVariants } from "../../primitives/button/button-variants.js";
import { Indicator } from "../../primitives/indicator/indicator.js";

/** Set on the root element of the page while a fixed bar is mounted. */
const HEIGHT_VARIABLE = "--bottom-nav-height";

const bottomNavVariants = cva(
	[
		"border-t border-border bg-background text-foreground",
		// Room for the phone's edges: the home bar, and the notch when it is held sideways.
		"pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]",
	].join(" "),
	{
		variants: {
			position: {
				fixed: "fixed inset-x-0 bottom-0 z-40",
				sticky: "sticky bottom-0 z-40",
				static: "",
			},
			hideFrom: {
				sm: "sm:hidden",
				md: "md:hidden",
				lg: "lg:hidden",
				xl: "xl:hidden",
				never: "",
			},
		},
		defaultVariants: { position: "fixed", hideFrom: "md" },
	},
);

/** Props for {@link BottomNav}. */
export interface BottomNavProps
	extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof bottomNavVariants> {
	/** Forwarded ref onto the `<nav>`. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Three to five {@link BottomNavItem}, with at most one {@link BottomNavAction} between them. */
	children: React.ReactNode;
}

/** The mark on a {@link BottomNavItem}. */
export interface BottomNavBadge {
	/** What the mark means, read by screen readers: "3 unread messages". */
	label: string;
	/** Number to show. Without it the mark is a dot. Zero hides the mark. */
	count?: number;
	/** Highest number shown before it becomes `max+`. Default `99`. */
	max?: number;
}

interface BottomNavTargetProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
	/** Forwarded ref onto the link or button. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Where the link goes. Without it, a button is rendered. */
	href?: string;
	/** Render the single child instead, such as a router's link. Leave that child empty. */
	asChild?: boolean;
	/** The element to render when `asChild` is set. */
	children?: React.ReactNode;
}

/** Props for {@link BottomNavItem}. */
export interface BottomNavItemProps extends BottomNavTargetProps {
	/** Icon above the label. */
	icon: React.ReactNode;
	/** Short name of the place. One word is best: text that does not fit is cut. */
	label: string;
	/** Mark this as the place the user is in. */
	current?: boolean;
	/** A count or a dot on the icon. */
	badge?: BottomNavBadge;
}

/** Props for {@link BottomNavAction}. */
export interface BottomNavActionProps extends BottomNavTargetProps {
	/** Icon in the round button. */
	icon: React.ReactNode;
	/** Name of the action, read by screen readers. */
	label: string;
}

/**
 * The link, button or child element that an item is made of.
 * @returns The element around `inside`
 */
function BottomNavTarget({
	ref,
	href,
	asChild = false,
	inside,
	children,
	...props
}: BottomNavTargetProps & { inside: React.ReactNode }) {
	const setRef = useMergedRef<HTMLElement>(null, ref);
	if (asChild) {
		return (
			<Slot ref={setRef} {...props}>
				{inside}
				<Slottable>{children}</Slottable>
			</Slot>
		);
	}
	if (href !== undefined) {
		return (
			<a ref={setRef} href={href} {...props}>
				{inside}
			</a>
		);
	}
	return (
		<button ref={setRef} type="button" {...props}>
			{inside}
		</button>
	);
}

/**
 * The bar of main places at the foot of a phone screen.
 *
 * While a `fixed` bar is mounted, `--bottom-nav-height` on the root element
 * holds its height with the phone's edge included, and `0px` while the bar is
 * hidden. Give the page that much room at its foot.
 * @example
 * ```tsx
 * <main className="pb-[var(--bottom-nav-height,0px)]">…</main>
 * <BottomNav aria-label="Main">
 *   <BottomNavItem href="/" icon={<Home />} label="Home" current />
 *   <BottomNavItem href="/inbox" icon={<Mail />} label="Inbox" badge={{ count: 3, label: "3 unread" }} />
 *   <BottomNavItem href="/profile" icon={<User />} label="Profile" />
 * </BottomNav>
 * ```
 * @returns A navigation landmark with a list of places.
 */
export function BottomNav({
	ref,
	position = "fixed",
	hideFrom,
	className,
	children,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	...props
}: BottomNavProps) {
	const navRef = React.useRef<HTMLElement>(null);
	const setNav = useMergedRef(navRef, ref);

	React.useEffect(() => {
		const nav = navRef.current;
		if (!nav || position !== "fixed") return;
		const root = document.documentElement;
		const publish = () => root.style.setProperty(HEIGHT_VARIABLE, `${nav.offsetHeight}px`);
		publish();
		// The border box, since the padding for the phone's edge changes on rotation.
		// It also reports 0 when a width hides the bar.
		const observer = new ResizeObserver(publish);
		observer.observe(nav, { box: "border-box" });
		return () => {
			observer.disconnect();
			root.style.removeProperty(HEIGHT_VARIABLE);
		};
	}, [position]);

	return (
		<nav
			ref={setNav}
			aria-label={ariaLabelledBy ? ariaLabel : (ariaLabel ?? "Main")}
			aria-labelledby={ariaLabelledBy}
			className={cn(bottomNavVariants({ position, hideFrom }), className)}
			{...props}
		>
			{/* Safari drops the list role without markers, so it is written out. */}
			<ul role="list" className="mx-auto flex max-w-lg items-stretch">
				{children}
			</ul>
		</nav>
	);
}

/**
 * One place in a {@link BottomNav}: a link with `href`, a button without it.
 * @returns A list item with the link or button.
 */
export function BottomNavItem({
	icon,
	label,
	current = false,
	badge,
	href,
	asChild,
	className,
	...props
}: BottomNavItemProps) {
	const isLink = asChild || href !== undefined;
	const inside = (
		<>
			<span
				aria-hidden="true"
				className={cn(
					"flex h-7 w-12 items-center justify-center rounded-full [&_svg]:size-5 [&_svg]:shrink-0",
					"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
					"group-hover/place:bg-muted group-aria-[current]/place:bg-primary/10",
					// High contrast mode drops the fill.
					"forced-colors:group-aria-[current]/place:[outline:2px_solid_CanvasText]",
				)}
			>
				{badge ? (
					<Indicator label={badge.label} count={badge.count} max={badge.max}>
						{icon}
					</Indicator>
				) : (
					icon
				)}
			</span>
			<span className="w-full truncate text-center text-xs font-medium leading-4 group-aria-[current]/place:font-semibold">
				{label}
			</span>
			{/* After the label, so that it is read "Inbox 3 unread". */}
			{badge && badge.count !== 0 ? <span className="sr-only">{badge.label}</span> : null}
		</>
	);
	return (
		<li className="flex min-w-0 flex-1">
			<BottomNavTarget
				// A child that knows its own state, such as a router's link, may set it instead.
				{...(current ? { "aria-current": isLink ? "page" : "true" } : {})}
				{...props}
				href={href}
				asChild={asChild}
				inside={inside}
				className={cn(
					"group/place flex min-h-14 w-full min-w-0 cursor-pointer touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-muted-foreground",
					"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
					"hover:text-foreground aria-[current]:text-primary",
					// Inset: the bar touches the edges of the window.
					"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
					className,
				)}
			/>
		</li>
	);
}

/**
 * The round main button of a {@link BottomNav}, raised over the bar. Place it
 * between the items, with as many before it as after it.
 * @returns A list item with the button, or a link with `href`.
 */
export function BottomNavAction({ icon, label, className, ...props }: BottomNavActionProps) {
	return (
		<li className="flex min-w-0 flex-1 items-start justify-center">
			<BottomNavTarget
				aria-label={label}
				{...props}
				inside={
					<span aria-hidden="true" className="inline-flex">
						{icon}
					</span>
				}
				className={cn(
					buttonVariants(),
					"-mt-4 size-14 shrink-0 touch-manipulation rounded-full p-0 shadow-lg ring-4 ring-background hover:shadow-xl motion-reduce:transition-none [&_svg]:size-6",
					className,
				)}
			/>
		</li>
	);
}
