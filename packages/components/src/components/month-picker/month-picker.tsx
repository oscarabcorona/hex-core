"use client";

import * as React from "react";
import { DateFormInput, isoDay, useDateState } from "../../_shared/date-control.js";
import { cn } from "../../lib/utils.js";

/** The length of the period each cell stands for. */
export type MonthPickerGranularity = "month" | "quarter" | "year";

/** Props for the MonthPicker component. */
export interface MonthPickerProps {
	/** What one cell stands for. */
	granularity?: MonthPickerGranularity;
	/** Controlled value: any date inside the period. Pass `null` for none; leave undefined for uncontrolled use. */
	value?: Date | null;
	/** Starting value when uncontrolled. A form reset returns to it. */
	defaultValue?: Date | null;
	/** Called with the first day of the chosen period, at local midnight. */
	onValueChange?: (value: Date | null) => void;
	/** Date whose page shows first when there is no value. Today when omitted. */
	defaultViewDate?: Date;
	/** Earliest selectable period, given as any date inside it. */
	min?: Date;
	/** Latest selectable period, given as any date inside it. */
	max?: Date;
	/** BCP 47 locale for month names. */
	locale?: string;
	/** Name of the button that goes one page back. */
	previousLabel?: string;
	/** Name of the button that goes one page forward. */
	nextLabel?: string;
	/** Text of a quarter cell. Also starts its accessible name, before the year. */
	formatQuarter?: (quarter: number) => string;
	/** Disable every cell and leave the value out of form submission. */
	disabled?: boolean;
	/** Block form submission without a value. */
	required?: boolean;
	/** Form field name. Submits `YYYY-MM`, `YYYY-Q1` to `YYYY-Q4`, or `YYYY`. */
	name?: string;
	/** Extra class names on the panel. */
	className?: string;
	/** Ref to the panel. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Name of the picker. */
	"aria-label"?: string;
	/** Id of a visible label that names the picker. */
	"aria-labelledby"?: string;
	/** Id of hint or error text. */
	"aria-describedby"?: string;
}

/**
 * Periods are counted from year 0, so a period is one integer and moving by a
 * cell, a row or a page is plain addition.
 */
const LAYOUT: Record<
	MonthPickerGranularity,
	{ perYear: number; pageSize: number; columns: number; previous: string; next: string }
> = {
	month: { perYear: 12, pageSize: 12, columns: 3, previous: "Previous year", next: "Next year" },
	quarter: { perYear: 4, pageSize: 4, columns: 2, previous: "Previous year", next: "Next year" },
	year: { perYear: 1, pageSize: 12, columns: 3, previous: "Previous years", next: "Next years" },
};

/**
 * Number of the period that holds a date.
 * @returns The period number
 */
function toPeriod(date: Date, perYear: number): number {
	return date.getFullYear() * perYear + Math.floor((date.getMonth() * perYear) / 12);
}

/**
 * First day of a period.
 * @returns Local midnight of that day
 */
function periodStart(period: number, perYear: number): Date {
	return new Date(Math.floor(period / perYear), (period % perYear) * (12 / perYear), 1);
}

/**
 * Form value of a period.
 * @returns The text, empty without a date
 */
function periodKey(date: Date | null, granularity: MonthPickerGranularity): string {
	if (!date) return "";
	if (granularity === "month") return isoDay(date).slice(0, 7);
	const year = isoDay(date).slice(0, 4);
	return granularity === "year" ? year : `${year}-Q${Math.floor(date.getMonth() / 3) + 1}`;
}

/**
 * Default text of a quarter.
 * @returns `Q1` to `Q4`
 */
function defaultFormatQuarter(quarter: number): string {
	return `Q${quarter}`;
}

/**
 * Today only changes with the clock, so there is nothing to listen to.
 * @returns Nothing to clean up
 */
const neverChanges = () => () => {};

/**
 * Local midnight of today. Null on the server and while hydrating, because the
 * server's clock and time zone can give another day than the browser's.
 * @returns The day, or null while it is unknown
 */
function useToday(): Date | null {
	const time = React.useSyncExternalStore<number | null>(
		neverChanges,
		() => new Date().setHours(0, 0, 0, 0),
		() => null,
	);
	return time === null ? null : new Date(time);
}

/**
 * Chevron that points along the reading direction.
 * @returns An icon button
 */
function PageButton({
	label,
	direction,
	disabled,
	atLimit,
	onClick,
}: {
	label: string;
	direction: "previous" | "next";
	disabled: boolean;
	/** Nothing further that way. The button stays focusable, so reaching the limit does not drop focus. */
	atLimit: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			disabled={disabled}
			aria-disabled={atLimit || undefined}
			onClick={() => {
				if (!atLimit) onClick();
			}}
			className={cn(
				"inline-flex size-7 items-center justify-center rounded-md border border-foreground/[0.08] text-muted-foreground",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"hover:bg-accent hover:text-accent-foreground hover:shadow-sm active:scale-[0.98]",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				"disabled:pointer-events-none disabled:opacity-50",
				"aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:hover:text-muted-foreground aria-disabled:hover:shadow-none aria-disabled:active:scale-100",
			)}
		>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className="size-4 rtl:-scale-x-100"
				aria-hidden="true"
			>
				<path d={direction === "previous" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
			</svg>
		</button>
	);
}

/**
 * Grid for picking a whole month, quarter or year, with page navigation.
 *
 * Renders inline. Put it in a Popover for a field-sized trigger.
 * @returns A panel with previous / next buttons and a keyboard-navigable grid.
 * @example
 * ```tsx
 * <MonthPicker aria-label="Billing month" defaultValue={new Date(2026, 11, 1)} />
 * ```
 */
function MonthPicker({
	granularity = "month",
	value,
	defaultValue = null,
	onValueChange,
	defaultViewDate,
	min,
	max,
	locale = "en-US",
	previousLabel,
	nextLabel,
	formatQuarter = defaultFormatQuarter,
	disabled = false,
	required,
	name,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	"aria-describedby": ariaDescribedby,
}: MonthPickerProps) {
	const { perYear, pageSize, columns, previous, next } = LAYOUT[granularity];
	const [current, setCurrent, reset] = useDateState(value, defaultValue, onValueChange);
	const selected = current ? toPeriod(current, perYear) : null;
	const first = min ? toPeriod(min, perYear) : 1000 * perYear;
	const last = max ? toPeriod(max, perYear) : 9999 * perYear + perYear - 1;
	const clamp = (period: number) => Math.max(first, Math.min(last, period));

	// The date the grid's tab stop is on. Kept as a date so it survives a change
	// of granularity.
	const [cursorDate, setCursorDate] = React.useState(current ?? defaultViewDate ?? null);
	const [syncedKey, setSyncedKey] = React.useState(isoDay(current));
	if (isoDay(current) !== syncedKey) {
		setSyncedKey(isoDay(current));
		if (current) setCursorDate(current);
	}

	const titleId = React.useId();
	const gridRef = React.useRef<HTMLDivElement>(null);
	const focusCursor = React.useRef(false);

	const today = useToday();
	// With no date to show and today still unknown, the grid keeps its place but is not shown.
	const viewDate = cursorDate ?? today;
	const cursor = clamp(toPeriod(viewDate ?? new Date(2000, 0, 1), perYear));
	const page = Math.floor(cursor / pageSize);
	const pageStart = page * pageSize;

	React.useEffect(() => {
		if (!focusCursor.current) return;
		focusCursor.current = false;
		gridRef.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus();
	});

	const moveTo = (period: number, focus: boolean) => {
		focusCursor.current = focus;
		setCursorDate(periodStart(clamp(period), perYear));
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.altKey || event.metaKey) return;
		const inRow = (cursor - pageStart) % columns;
		const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
		const targets: Partial<Record<string, number>> = {
			ArrowRight: cursor + forward,
			ArrowLeft: cursor - forward,
			ArrowDown: cursor + columns,
			ArrowUp: cursor - columns,
			PageDown: cursor + pageSize,
			PageUp: cursor - pageSize,
			Home: event.ctrlKey ? pageStart : cursor - inRow,
			End: event.ctrlKey ? pageStart + pageSize - 1 : cursor - inRow + columns - 1,
		};
		const target = targets[event.key];
		if (target === undefined) return;
		event.preventDefault();
		moveTo(target, true);
	};

	const short = new Intl.DateTimeFormat(locale, { calendar: "gregory", month: "short" });
	const withYear = new Intl.DateTimeFormat(locale, {
		calendar: "gregory",
		month: "short",
		year: "numeric",
	});
	const cellText = (date: Date): { text: string; label?: string } => {
		const year = String(date.getFullYear());
		if (granularity === "year") return { text: year };
		const isMonth = granularity === "month";
		const text = isMonth ? short.format(date) : formatQuarter(date.getMonth() / 3 + 1);
		// The name has to contain the visible text, or voice control cannot find the
		// cell. Some languages write a month differently beside a year.
		const name = isMonth ? withYear.format(date) : "";
		return { text, label: name.includes(text) ? name : `${text} ${year}` };
	};

	const currentPeriod = today && toPeriod(today, perYear);
	const periods = Array.from({ length: pageSize }, (_, index) => pageStart + index);
	const rows = Array.from({ length: pageSize / columns }, (_, row) =>
		periods.slice(row * columns, (row + 1) * columns),
	);

	return (
		<div
			ref={ref}
			role="group"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby}
			aria-describedby={ariaDescribedby}
			className={cn(
				"relative inline-flex w-64 flex-col p-[var(--space-3,0.75rem)]",
				!viewDate && "invisible",
				className,
			)}
		>
			<div className="mb-[var(--space-3,0.75rem)] flex items-center justify-between">
				<PageButton
					label={previousLabel ?? previous}
					direction="previous"
					disabled={disabled}
					atLimit={pageStart <= first}
					onClick={() => moveTo(cursor - pageSize, false)}
				/>
				<div id={titleId} aria-live="polite" className="text-sm font-medium tabular-nums">
					{granularity === "year" ? `${pageStart} – ${pageStart + pageSize - 1}` : page}
				</div>
				<PageButton
					label={nextLabel ?? next}
					direction="next"
					disabled={disabled}
					atLimit={pageStart + pageSize - 1 >= last}
					onClick={() => moveTo(cursor + pageSize, false)}
				/>
			</div>
			<div
				ref={gridRef}
				role="grid"
				aria-labelledby={titleId}
				aria-disabled={disabled || undefined}
				onKeyDown={handleKeyDown}
				className="flex flex-col gap-[var(--space-1,0.25rem)]"
			>
				{rows.map((row) => (
					<div key={row[0]} role="row" className="flex gap-[var(--space-1,0.25rem)]">
						{row.map((period) => {
							const date = periodStart(period, perYear);
							const { text, label } = cellText(date);
							const isSelected = period === selected;
							return (
								<div key={period} role="gridcell" aria-selected={isSelected} className="flex-1">
									<button
										type="button"
										tabIndex={period === cursor ? 0 : -1}
										disabled={disabled || period < first || period > last}
										aria-label={label}
										aria-current={period === currentPeriod ? "date" : undefined}
										onClick={() => {
											moveTo(period, false);
											setCurrent(date);
										}}
										className={cn(
											"inline-flex h-[var(--control-height-sm,2.25rem)] w-full items-center justify-center rounded-md text-sm tabular-nums",
											"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
											"hover:bg-accent hover:text-accent-foreground hover:shadow-sm active:scale-[0.98]",
											"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
											"disabled:pointer-events-none disabled:opacity-50",
											"aria-[current=date]:font-semibold aria-[current=date]:underline aria-[current=date]:underline-offset-4",
											isSelected &&
												"bg-primary font-medium text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground forced-colors:forced-color-adjust-none forced-colors:!bg-[Highlight] forced-colors:!text-[HighlightText]",
										)}
									>
										{text}
									</button>
								</div>
							);
						})}
					</div>
				))}
			</div>
			{name || required ? (
				<DateFormInput
					name={name}
					value={periodKey(current, granularity)}
					required={required}
					disabled={disabled}
					onFocusRequest={() =>
						gridRef.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus()
					}
					onReset={reset}
				/>
			) : null}
		</div>
	);
}

export { MonthPicker };
