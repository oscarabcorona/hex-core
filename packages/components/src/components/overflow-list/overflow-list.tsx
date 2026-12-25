"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "../popover/popover.js";
import { fitCount } from "./overflow-list-fit.js";

/** Props for the OverflowList component. */
export interface OverflowListProps {
	/** The items, one per child. Give each a stable `key` when the list changes. */
	children: React.ReactNode;
	/** Accessible name of the "+N" button. Start it with the visible "+N". */
	overflowLabel?: (count: number) => string;
	/** Close the "+N" panel after a click on a button or link inside it. */
	closeOnSelect?: boolean;
	/** Extra class names on the row. Set the spacing here with a `gap-*` class. */
	className?: string;
	/** Ref to the row. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Accessible name of the list. */
	"aria-label"?: string;
	/** Id of a visible label that names the list. */
	"aria-labelledby"?: string;
}

// React 18 warns about layout effects during server rendering.
const useClientLayoutEffect =
	typeof document === "undefined" ? React.useEffect : React.useLayoutEffect;

const INDICATOR_CLASS =
	"inline-flex h-7 shrink-0 items-center rounded-md border border-foreground/20 bg-background px-[var(--space-2,0.5rem)] text-xs font-medium tabular-nums";

/**
 * The key React.Children.toArray gives a child, or its position.
 * @returns A key that is unique among siblings
 */
function childKey(child: React.ReactNode, index: number): React.Key {
	return React.isValidElement(child) ? (child.key ?? index) : index;
}

/**
 * One row that shows as many children as fit and puts the rest behind a "+N"
 * button.
 *
 * Items that do not fit stay in the row, invisible and out of the tab order, so
 * their width is always known. The first render, on the server too, shows every
 * item clipped to the row.
 * @returns A list and, when needed, a button that opens the hidden items.
 * @example
 * ```tsx
 * <OverflowList aria-label="Reviewers" className="gap-2">
 *   <Tag>Ana</Tag>
 *   <Tag>Ben</Tag>
 *   <Tag>Chloe</Tag>
 * </OverflowList>
 * ```
 */
function OverflowList({
	children,
	overflowLabel = (count) => `+${count} more`,
	closeOnSelect = true,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
}: OverflowListProps) {
	const items = React.Children.toArray(children);
	const keys = items.map(childKey).join("|");
	const listRef = React.useRef<HTMLUListElement>(null);
	const sizerRef = React.useRef<HTMLSpanElement>(null);
	const [open, setOpen] = React.useState(false);
	// Null until measured: everything renders.
	const [fit, setFit] = React.useState<number | null>(null);

	useClientLayoutEffect(() => {
		const list = listRef.current;
		const sizer = sizerRef.current;
		const row = list?.parentElement;
		if (!list || !sizer || !row) return;

		const measure = () => {
			const outer = row.getBoundingClientRect().width;
			// Zero means hidden, for example inside a closed tab. Keep the last result.
			if (outer === 0) return;
			const style = getComputedStyle(row);
			const pixels = (length: string) => Number.parseFloat(length) || 0;
			const available =
				outer -
				pixels(style.paddingLeft) -
				pixels(style.paddingRight) -
				pixels(style.borderLeftWidth) -
				pixels(style.borderRightWidth);
			const widths = [...list.children].map((item) => item.getBoundingClientRect().width);
			setFit(fitCount(widths, available, pixels(style.columnGap), sizer.getBoundingClientRect().width));
		};

		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(row);
		observer.observe(sizer);
		for (const item of list.children) observer.observe(item);
		return () => observer.disconnect();
	}, [keys]);

	const visible = Math.min(fit ?? items.length, items.length);
	const hidden = items.slice(visible);
	// Without this the panel would open by itself once items stop fitting again.
	if (open && hidden.length === 0) setOpen(false);

	return (
		<div
			ref={ref}
			className={cn(
				"relative flex w-full min-w-0 items-center gap-[var(--gap-sm,0.5rem)]",
				// Clips the invisible items but leaves room for focus rings.
				"overflow-clip [overflow-clip-margin:0.375rem]",
				className,
			)}
		>
			<ul aria-label={ariaLabel} aria-labelledby={ariaLabelledby} ref={listRef} className="contents">
				{items.map((child, index) => (
					<li
						key={childKey(child, index)}
						data-overflowing={index >= visible || undefined}
						className={cn(
							"w-max shrink-0",
							// Opacity too: a child with a transition would delay the visibility change.
							index >= visible && "pointer-events-none invisible absolute start-0 opacity-0",
						)}
					>
						{child}
					</li>
				))}
			</ul>
			{/* As wide as the button can get, so the button never changes the result. */}
			<span ref={sizerRef} aria-hidden="true" className={cn(INDICATOR_CLASS, "invisible absolute start-0")}>
				+{items.length}
			</span>
			{hidden.length > 0 ? (
				<Popover open={open} onOpenChange={setOpen}>
					<PopoverTrigger asChild>
						<button
							type="button"
							aria-label={overflowLabel(hidden.length)}
							className={cn(
								INDICATOR_CLASS,
								"shadow-sm transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
								"hover:bg-accent hover:text-accent-foreground hover:shadow-md active:scale-[0.98]",
								"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							)}
						>
							{/* Isolated, or it reads "3+" in right-to-left pages. */}
							<bdi dir="ltr">+{hidden.length}</bdi>
						</button>
					</PopoverTrigger>
					<PopoverContent
						align="end"
						collisionPadding={8}
						aria-label={overflowLabel(hidden.length)}
						className="max-h-80 w-auto min-w-32 max-w-[calc(100vw-1rem)] overflow-y-auto p-[var(--space-2,0.5rem)]"
						onClick={(event) => {
							const target = event.target;
							if (closeOnSelect && target instanceof Element && target.closest("a, button")) {
								setOpen(false);
							}
						}}
					>
						<ul className="flex flex-col items-start gap-[var(--gap-sm,0.5rem)]">
							{hidden.map((child, index) => (
								<li key={childKey(child, index)}>{child}</li>
							))}
						</ul>
					</PopoverContent>
				</Popover>
			) : null}
		</div>
	);
}

export { OverflowList };
