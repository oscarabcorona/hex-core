import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const dataListVariants = cva("group/data-list m-0 w-full text-sm", {
	variants: {
		layout: {
			horizontal: "flex flex-col gap-[var(--space-3,0.75rem)]",
			vertical: "flex flex-col gap-[var(--space-4,1rem)]",
			grid: "grid grid-cols-[repeat(auto-fit,minmax(min(12rem,100%),1fr))] gap-[var(--space-4,1rem)]",
		},
		divided: { true: "", false: "" },
	},
	compoundVariants: [
		{
			layout: ["horizontal", "vertical"],
			divided: true,
			className:
				"gap-0 divide-y divide-border *:py-[var(--space-3,0.75rem)] *:first:pt-0 *:last:pb-0",
		},
	],
	defaultVariants: { layout: "horizontal", divided: false },
});

/** Props for {@link DataList}. */
export interface DataListProps extends React.HTMLAttributes<HTMLDListElement> {
	/** Forwarded ref onto the `dl`. Needs React 19. */
	ref?: React.Ref<HTMLDListElement>;
	/** Label beside the value, above it, or above it in columns. Defaults to `horizontal`. */
	layout?: NonNullable<VariantProps<typeof dataListVariants>["layout"]>;
	/** Draw a line between pairs. No effect on the grid layout. */
	divided?: boolean;
}

/**
 * Label and value pairs, as a description list.
 * @returns A `dl` holding {@link DataListItem} pairs.
 * @example
 * ```tsx
 * <DataList>
 *   <DataListItem>
 *     <DataListLabel>Plan</DataListLabel>
 *     <DataListValue>Team</DataListValue>
 *   </DataListItem>
 * </DataList>
 * ```
 */
export function DataList({
	layout = "horizontal",
	divided = false,
	className,
	ref,
	...props
}: DataListProps) {
	return (
		<dl
			ref={ref}
			data-layout={layout}
			className={cn(dataListVariants({ layout, divided }), className)}
			{...props}
		/>
	);
}

/** Props for {@link DataListItem}. */
export interface DataListItemProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the pair's wrapper. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * One label with its value or values.
 * @returns A `div`, the only wrapper a `dl` allows.
 */
export function DataListItem({ className, ref, ...props }: DataListItemProps) {
	return (
		<div
			ref={ref}
			className={cn(
				"flex min-w-0 flex-col gap-[var(--space-1,0.25rem)]",
				"group-data-[layout=horizontal]/data-list:grid group-data-[layout=horizontal]/data-list:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] group-data-[layout=horizontal]/data-list:items-baseline group-data-[layout=horizontal]/data-list:gap-x-[var(--space-4,1rem)]",
				className,
			)}
			{...props}
		/>
	);
}

/** Props for {@link DataListLabel}. */
export interface DataListLabelProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the `dt`. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
}

/**
 * The name of the value.
 * @returns A `dt`.
 */
export function DataListLabel({ className, ref, ...props }: DataListLabelProps) {
	return (
		<dt ref={ref} className={cn("break-words leading-6 text-muted-foreground", className)} {...props} />
	);
}

/** Props for {@link DataListValue}. */
export interface DataListValueProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the `dd`. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Select the whole value with one click, for ids and keys people copy. */
	selectAll?: boolean;
}

/**
 * The value. Long values wrap and are never cut, so a copied value is complete.
 * @returns A `dd`.
 */
export function DataListValue({ selectAll = false, className, ref, ...props }: DataListValueProps) {
	return (
		<dd
			ref={ref}
			className={cn(
				"m-0 min-w-0 font-medium leading-6 text-foreground [overflow-wrap:anywhere]",
				"group-data-[layout=horizontal]/data-list:col-start-2",
				selectAll && "select-all",
				className,
			)}
			{...props}
		/>
	);
}
