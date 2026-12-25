import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Link, type LinkProps } from "../../primitives/link/link.js";

const itemVariants = cva(
	[
		"relative flex w-full items-center rounded-md text-foreground",
		"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
		"has-[[data-slot=item-link]]:hover:bg-accent has-[[data-slot=item-link]]:hover:shadow-sm",
	].join(" "),
	{
		variants: {
			variant: {
				default: "",
				outline: "border border-border bg-background shadow-sm",
				muted: "bg-muted",
			},
			size: {
				sm: "gap-[var(--space-2,0.5rem)] px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]",
				md: "gap-[var(--space-3,0.75rem)] p-[var(--space-4,1rem)]",
			},
		},
		defaultVariants: { variant: "default", size: "md" },
	},
);

const itemMediaVariants = cva("flex shrink-0 items-center justify-center", {
	variants: {
		variant: {
			default: "",
			icon: "size-10 rounded-md border border-border bg-muted text-muted-foreground [&_svg]:size-5",
		},
	},
	defaultVariants: { variant: "default" },
});

/** Props for {@link Item}. */
export interface ItemProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof itemVariants> {
	/** Forwarded ref onto the row. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * One row: media, title, description and actions. Put an {@link ItemLink} in
 * the title to make the whole row a link while its actions keep working.
 * @returns A flex row.
 */
export function Item({ variant, size, className, ref, ...props }: ItemProps) {
	return <div ref={ref} className={cn(itemVariants({ variant, size }), className)} {...props} />;
}

/** Props for {@link ItemMedia}. */
export interface ItemMediaProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof itemMediaVariants> {
	/** Forwarded ref onto the media box. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Leading avatar, thumbnail or icon.
 * @returns A box that does not shrink.
 */
export function ItemMedia({ variant, className, ref, ...props }: ItemMediaProps) {
	return <div ref={ref} className={cn(itemMediaVariants({ variant }), className)} {...props} />;
}

/** Props for {@link ItemContent}, {@link ItemTitle} and {@link ItemActions}. */
export interface ItemPartProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the part's element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Holds the title and description, and takes the free width.
 * @returns A column that can shrink below its text width.
 */
export function ItemContent({ className, ref, ...props }: ItemPartProps) {
	return <div ref={ref} className={cn("flex min-w-0 flex-1 flex-col gap-0.5", className)} {...props} />;
}

/**
 * The row's main text.
 * @returns A div; put a heading inside when the row starts a section.
 */
export function ItemTitle({ className, ref, ...props }: ItemPartProps) {
	return (
		<div ref={ref} className={cn("text-sm font-medium leading-5 break-words", className)} {...props} />
	);
}

/** Props for {@link ItemDescription}. */
export interface ItemDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {
	/** Forwarded ref onto the paragraph. Needs React 19. */
	ref?: React.Ref<HTMLParagraphElement>;
}

/**
 * Secondary text under the title.
 * @returns A paragraph.
 */
export function ItemDescription({ className, ref, ...props }: ItemDescriptionProps) {
	return (
		<p
			ref={ref}
			className={cn("text-sm leading-5 text-muted-foreground break-words", className)}
			{...props}
		/>
	);
}

/**
 * Trailing buttons or metadata. Sits above the row's link, so its controls
 * stay clickable.
 * @returns A row of controls.
 */
export function ItemActions({ className, ref, ...props }: ItemPartProps) {
	return (
		<div
			ref={ref}
			className={cn("relative z-10 flex shrink-0 items-center gap-[var(--space-2,0.5rem)]", className)}
			{...props}
		/>
	);
}

/** Props for {@link ItemLink}. */
export type ItemLinkProps = Omit<LinkProps, "variant">;

/**
 * The row's link. Its hit area covers the whole {@link Item}, but its name is
 * only the title, and no control is nested inside it.
 * @returns A {@link Link}; `asChild` renders a router's link.
 */
export function ItemLink({ className, ...props }: ItemLinkProps) {
	return (
		<Link
			data-slot="item-link"
			variant="subtle"
			className={cn(
				"after:absolute after:inset-0 after:rounded-md",
				"focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2",
				className,
			)}
			{...props}
		/>
	);
}

/** Props for {@link ItemGroup}. */
export interface ItemGroupProps extends React.HTMLAttributes<HTMLUListElement> {
	/** Forwarded ref onto the list. Needs React 19. */
	ref?: React.Ref<HTMLUListElement>;
	/** Draw a line between rows instead of leaving a gap. */
	divided?: boolean;
}

/**
 * A list of {@link Item} rows. Each child is placed in its own list item, so
 * pass the rows directly rather than inside a fragment.
 * @returns A `ul` announced with its number of rows.
 */
export function ItemGroup({ divided = false, className, children, ref, ...props }: ItemGroupProps) {
	return (
		// Safari drops list semantics from an unstyled list unless the role is explicit.
		<ul
			ref={ref}
			role="list"
			className={cn(
				"m-0 flex w-full list-none flex-col p-0",
				divided ? "divide-y divide-border" : "gap-[var(--space-2,0.5rem)]",
				className,
			)}
			{...props}
		>
			{React.Children.toArray(children).map((child, index) => (
				<li key={React.isValidElement(child) ? child.key : index}>{child}</li>
			))}
		</ul>
	);
}
