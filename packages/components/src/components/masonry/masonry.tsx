import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Number of columns a masonry layout can have. */
export type MasonryColumnCount = 1 | 2 | 3 | 4 | 5 | 6;

/** Column counts by screen width. Each applies from its breakpoint upward. */
export interface MasonryColumns {
	/** Columns on the smallest screens. */
	base?: MasonryColumnCount;
	/** Columns from 40rem. */
	sm?: MasonryColumnCount;
	/** Columns from 48rem. */
	md?: MasonryColumnCount;
	/** Columns from 64rem. */
	lg?: MasonryColumnCount;
	/** Columns from 80rem. */
	xl?: MasonryColumnCount;
}

/** Space between masonry items. */
export type MasonryGap = "sm" | "md" | "lg";

/** Props for {@link Masonry}. */
export interface MasonryProps extends React.HTMLAttributes<HTMLUListElement> {
	/** Forwarded ref onto the list element. Needs React 19. */
	ref?: React.Ref<HTMLUListElement>;
	/** One column count for every screen, or counts by breakpoint. */
	columns?: MasonryColumnCount | MasonryColumns;
	/** Space between items, both ways. */
	gap?: MasonryGap;
}

/** Props for {@link MasonryItem}. */
export interface MasonryItemProps extends React.LiHTMLAttributes<HTMLLIElement> {
	/** Forwarded ref onto the list item element. Needs React 19. */
	ref?: React.Ref<HTMLLIElement>;
}

// Written out in full: Tailwind only generates classes it can read in source.
const COLUMN_CLASSES: Record<keyof MasonryColumns, Record<MasonryColumnCount, string>> = {
	base: {
		1: "columns-1",
		2: "columns-2",
		3: "columns-3",
		4: "columns-4",
		5: "columns-5",
		6: "columns-6",
	},
	sm: {
		1: "sm:columns-1",
		2: "sm:columns-2",
		3: "sm:columns-3",
		4: "sm:columns-4",
		5: "sm:columns-5",
		6: "sm:columns-6",
	},
	md: {
		1: "md:columns-1",
		2: "md:columns-2",
		3: "md:columns-3",
		4: "md:columns-4",
		5: "md:columns-5",
		6: "md:columns-6",
	},
	lg: {
		1: "lg:columns-1",
		2: "lg:columns-2",
		3: "lg:columns-3",
		4: "lg:columns-4",
		5: "lg:columns-5",
		6: "lg:columns-6",
	},
	xl: {
		1: "xl:columns-1",
		2: "xl:columns-2",
		3: "xl:columns-3",
		4: "xl:columns-4",
		5: "xl:columns-5",
		6: "xl:columns-6",
	},
};

const GAP_CLASSES: Record<MasonryGap, string> = {
	sm: "[--masonry-gap:var(--gap-sm,0.5rem)]",
	md: "[--masonry-gap:var(--gap-md,1rem)]",
	lg: "[--masonry-gap:var(--gap-lg,1.5rem)]",
};

const DEFAULT_COLUMNS: MasonryColumns = { base: 1, sm: 2, lg: 3 };

/**
 * Packs items of different heights into columns with CSS alone, so it renders
 * on the server and never shifts after load.
 *
 * Items run down the first column, then down the next. That is also their
 * order in the document, so what is seen, read aloud and reached with Tab
 * always agrees.
 * @example
 * ```tsx
 * <Masonry columns={{ base: 1, md: 3 }}>
 *   <MasonryItem>First note</MasonryItem>
 *   <MasonryItem>Second note</MasonryItem>
 * </Masonry>
 * ```
 * @returns A list laid out in columns.
 */
function Masonry({ columns = DEFAULT_COLUMNS, gap = "md", className, ref, ...props }: MasonryProps) {
	const counts: MasonryColumns = typeof columns === "number" ? { base: columns } : columns;
	return (
		<ul
			ref={ref}
			// Safari drops the list role when the bullets are removed.
			role="list"
			className={cn(
				"m-0 list-none p-0 [column-gap:var(--masonry-gap)]",
				GAP_CLASSES[gap],
				COLUMN_CLASSES.base[counts.base ?? 1],
				counts.sm && COLUMN_CLASSES.sm[counts.sm],
				counts.md && COLUMN_CLASSES.md[counts.md],
				counts.lg && COLUMN_CLASSES.lg[counts.lg],
				counts.xl && COLUMN_CLASSES.xl[counts.xl],
				className,
			)}
			{...props}
		/>
	);
}

/**
 * One item of a {@link Masonry} list, kept whole within its column.
 * @returns A list item.
 */
function MasonryItem({ className, ref, ...props }: MasonryItemProps) {
	return (
		<li
			ref={ref}
			// Padding, unlike a margin, is never dropped at a column break, so
			// every column starts at the same height.
			className={cn("break-inside-avoid pb-[var(--masonry-gap)]", className)}
			{...props}
		/>
	);
}

export { Masonry, MasonryItem };
