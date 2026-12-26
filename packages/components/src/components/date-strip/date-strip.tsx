"use client";

import * as React from "react";
import { isoDay } from "../../_shared/date-control.js";
import { useControllable } from "../../_shared/use-controllable.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { Skeleton } from "../../primitives/skeleton/skeleton.js";
import { WEEK, dayAt, indexOfDay, localeWeekStart, weekStartIndex } from "./date-strip-days.js";

/** Something to show under a day. */
export interface DateStripMark {
	/** What the mark means, read with the day: "3 free times". */
	label: string;
	/** Number to show. A dot when omitted. */
	count?: number;
}

/** Every visible or spoken text that `Intl` cannot supply. */
export interface DateStripLabels {
	/** Button that goes one week back. */
	previousWeek: string;
	/** Button that goes one week forward. */
	nextWeek: string;
	/** Read with a day that cannot be chosen. */
	closed: string;
}

/** Props for {@link DateStrip}. */
export interface DateStripProps {
	/** Controlled day. Pass `null` for none; leave undefined for uncontrolled use. The time of day is ignored. */
	value?: Date | null;
	/** Starting day when uncontrolled. */
	defaultValue?: Date | null;
	/** Called with the first moment of the chosen day, in local time. */
	onValueChange?: (day: Date) => void;
	/** First day of the strip. Today when omitted. */
	from?: Date;
	/** Number of days. Without it the strip goes on week after week. */
	days?: number;
	/** Whether a day cannot be chosen. Return a text to say why: "Public holiday". */
	closed?: (day: Date) => boolean | string;
	/** Dot or count under a day. */
	mark?: (day: Date) => DateStripMark | null | undefined;
	/** Called with the first and last day in view, also for the first view. Load marks and closed days here. */
	onVisibleChange?: (first: Date, last: Date) => void;
	/** Fixed current time for the today marker. The live clock when omitted. */
	now?: Date;
	/** BCP 47 locale for names, numbers and the first day of the week. */
	locale?: string;
	/** First day of the week, 0 for Sunday to 6 for Saturday. Follows `locale` when omitted. */
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
	/** Translations for the texts. */
	labels?: Partial<DateStripLabels>;
	/** Extra class names on the frame. */
	className?: string;
	/** Ref to the frame. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Name of the strip. */
	"aria-label"?: string;
	/** Id of a heading that names the strip. */
	"aria-labelledby"?: string;
}

const DEFAULT_LABELS: DateStripLabels = {
	previousWeek: "Previous week",
	nextWeek: "Next week",
	closed: "Closed",
};

/** Days drawn ahead of a place in the strip, so a swipe finds them. */
const AHEAD = 4 * WEEK;

/** Days drawn behind it. */
const BEHIND = 2 * WEEK;

/**
 * Room before the week in view when it is far from the first day, about five
 * years. Browsers cannot scroll the width of thousands of years.
 */
const ROOM = 260 * WEEK;

const subscribeToNothing = () => () => {};

/**
 * Date texts for one locale.
 * @returns One function per text
 */
function createFormat(locale: string) {
	const formatter = (options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat(locale, { calendar: "gregory", ...options });
	const weekday = formatter({ weekday: "short" });
	const dayOfMonth = formatter({ day: "numeric" });
	const full = formatter({ dateStyle: "full" });
	const month = formatter({ month: "long", year: "numeric" });
	const medium = formatter({ dateStyle: "medium" });
	const count = new Intl.NumberFormat(locale);
	return {
		weekday: (day: Date) => weekday.format(day),
		dayOfMonth: (day: Date) => dayOfMonth.format(day),
		full: (day: Date) => full.format(day),
		months: (first: Date, last: Date) => month.formatRange(first, last),
		range: (first: Date, last: Date) => medium.formatRange(first, last),
		count: (value: number) => (value > 99 ? `${count.format(99)}+` : count.format(value)),
	};
}

/**
 * The current time. It only changes when a new day begins.
 * @returns The fixed time, or the live one
 */
function useToday(fixed: Date | undefined): Date {
	const [live, setLive] = React.useState(() => new Date());
	const isLive = fixed === undefined;
	React.useEffect(() => {
		if (!isLive) return;
		const timer = setInterval(() => {
			const next = new Date();
			setLive((current) => (isoDay(current) === isoDay(next) ? current : next));
		}, 60_000);
		return () => clearInterval(timer);
	}, [isLive]);
	return fixed ?? live;
}

/**
 * Where a day sits in the scroller.
 * @returns Pixels from the start of the view toward the end of the row, and the
 *   width of a day; null when nothing is laid out
 */
function measureDay(scroller: HTMLElement | null, index: number) {
	const cell = scroller?.querySelector(`[data-day-index="${index}"]`);
	if (!scroller || !cell) return null;
	const view = scroller.getBoundingClientRect();
	const box = cell.getBoundingClientRect();
	if (box.width === 0) return null;
	const rtl = getComputedStyle(scroller).direction === "rtl";
	return { rtl, width: box.width, offset: rtl ? view.right - box.right : box.left - view.left };
}

/**
 * The day at the start of the view.
 * @returns Its position, or null when nothing is laid out
 */
function readFirst(scroller: HTMLElement | null, drawn: readonly number[]): number | null {
	let nearest: { index: number; days: number } | null = null;
	for (const index of drawn) {
		const position = measureDay(scroller, index);
		if (!position) return null;
		const days = position.offset / position.width;
		// Measured from the closest day, since rounding adds up over many.
		if (!nearest || Math.abs(days) < Math.abs(nearest.days)) nearest = { index, days };
	}
	return nearest && Math.round(nearest.index - nearest.days);
}

/**
 * Arrow of the week buttons.
 * @returns A decorative icon
 */
function Arrow({ d }: { d: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="rtl:-scale-x-100"
			aria-hidden="true"
		>
			<path d={d} />
		</svg>
	);
}

/**
 * Days in one row to choose one from. A week is in view; the rest is a swipe,
 * an arrow button or a key away.
 *
 * Server markup is an empty frame of the same height, because the server's day
 * can differ from the browser's.
 * @returns The month in view with week buttons, above a row of days.
 * @example
 * ```tsx
 * <DateStrip
 *   aria-label="Day of the visit"
 *   value={day}
 *   onValueChange={setDay}
 *   closed={(date) => date.getDay() === 0 && "Closed on Sundays"}
 * />
 * ```
 */
export function DateStrip(props: DateStripProps) {
	const { className, ref, now } = props;
	const hydrated = React.useSyncExternalStore(
		subscribeToNothing,
		() => true,
		() => false,
	);
	const today = useToday(now);
	if (hydrated) return <DateStripDays {...props} today={today} />;
	return (
		<div ref={ref} aria-busy="true" className={cn("w-full min-w-0", className)}>
			<Skeleton className="h-28" />
		</div>
	);
}

/**
 * The strip once the browser's day is known.
 * @returns The frame with its days
 */
function DateStripDays({
	value: valueProp,
	defaultValue = null,
	onValueChange,
	from: fromProp,
	days,
	closed,
	mark,
	onVisibleChange,
	today,
	locale = "en-US",
	weekStartsOn: weekStartsOnProp,
	labels: labelOverrides,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
}: DateStripProps & { today: Date }) {
	const [value, setValue] = useControllable<Date | null>(valueProp, defaultValue, (next) => {
		if (next) onValueChange?.(next);
	});
	const labels = { ...DEFAULT_LABELS, ...labelOverrides };
	const format = React.useMemo(() => createFormat(locale), [locale]);
	const localeStart = React.useMemo(() => localeWeekStart(locale), [locale]);
	const weekStartsOn = weekStartsOnProp ?? localeStart;
	const from = dayAt(fromProp ?? today, 0);
	const fromKey = isoDay(from);
	const total = days === undefined ? Infinity : Math.max(0, Math.floor(days));

	// Position of a date when the strip holds it, otherwise null.
	const positionOf = (date: Date | null) => {
		if (!date) return null;
		const index = indexOfDay(from, date);
		return index >= 0 && index < total ? index : null;
	};
	const selected = positionOf(value);
	const todayIndex = positionOf(today);
	// Position that keeps a whole week in view.
	const clampFirst = (index: number) => Math.max(0, Math.min(index, total - WEEK));
	const weekOf = (index: number) => clampFirst(weekStartIndex(from, index, weekStartsOn));

	const [first, setFirst] = React.useState(() => weekOf(selected ?? todayIndex ?? 0));
	/** Where the last scroll was, when that is away from the days drawn around `first`. */
	const [near, setNear] = React.useState(first);
	/** The first position that can be scrolled to. */
	const [origin, setOrigin] = React.useState(() => Math.max(0, first - ROOM));
	const [cursor, setCursor] = React.useState<number | null>(null);
	const [paged, setPaged] = React.useState("");
	const [reasonFor, setReasonFor] = React.useState<number | null>(null);

	// The strip was moved from outside: a new first day, or another chosen day.
	const selectedKey = isoDay(value);
	const outsideKey = `${fromKey} ${selectedKey}`;
	const [lastOutside, setLastOutside] = React.useState({ outsideKey, fromKey });
	if (lastOutside.outsideKey !== outsideKey) {
		const target = selected ?? todayIndex ?? 0;
		const moved = lastOutside.fromKey !== fromKey;
		const hidden = selected !== null && (selected < first || selected >= first + WEEK);
		setLastOutside({ outsideKey, fromKey });
		setCursor(null);
		setReasonFor(null);
		if (moved || hidden) setFirst(weekOf(target));
	} else if (first > clampFirst(first)) {
		// There are fewer days than before.
		setFirst(clampFirst(first));
		setReasonFor(null);
	}
	if ((origin > 0 && first < origin + AHEAD) || first > origin + 2 * ROOM) {
		const next = Math.max(0, first - ROOM);
		if (next !== origin) setOrigin(next);
	}

	const last = Math.min(first + WEEK, total) - 1;
	const inStrip = (index: number | null) =>
		index !== null && index >= origin && index < total ? index : null;
	const tabStop = inStrip(cursor) ?? inStrip(selected) ?? inStrip(todayIndex) ?? first;

	// Only the days near the view, those a glide leads to and the tab stop are drawn.
	const isDrawable = (index: number) => index >= origin && index < total;
	const drawn = [
		...new Set([
			tabStop,
			...[near, first].flatMap((index) =>
				Array.from({ length: BEHIND + AHEAD }, (_, offset) => index - BEHIND + offset),
			),
		]),
	]
		.filter(isDrawable)
		.sort((a, b) => a - b);
	/** Where the strip ends for now. An endless one always has room ahead. */
	const extent = Math.min(total, Math.max(near, first, tabStop) + 2 * AHEAD);
	/** Width of a day, in percent of the view. */
	const share = 100 / Math.min(WEEK, Math.max(1, total));

	const scrollerRef = React.useRef<HTMLDivElement>(null);
	const focusCursor = React.useRef(false);
	const settle = React.useRef<ReturnType<typeof setTimeout>>(undefined);

	const visibleRef = React.useRef(onVisibleChange);
	React.useEffect(() => {
		visibleRef.current = onVisibleChange;
	});

	// The first view appears in place; later moves glide, by the scroller's own CSS.
	// A hidden strip has no layout: null until it is shown.
	const placed = React.useRef<{ first: number; origin: number } | null>(null);
	const place = () => {
		const scroller = scrollerRef.current;
		const position = measureDay(scroller, first);
		if (!scroller || !position) {
			placed.current = null;
			return;
		}
		clearTimeout(settle.current);
		const before = placed.current;
		const glides = before?.origin === origin && Math.abs(before.first - first) <= 2 * AHEAD;
		placed.current = { first, origin };
		if (Math.abs(position.offset) < 1) return;
		// Not scrollBy: Firefox adds that to its own move back to the last snapped day.
		scroller.scrollTo({
			left: scroller.scrollLeft + (position.rtl ? -position.offset : position.offset),
			behavior: glides ? "auto" : "instant",
		});
	};
	const placeRef = React.useRef(place);
	React.useLayoutEffect(() => {
		placeRef.current = place;
	});
	React.useLayoutEffect(() => placeRef.current(), [first, fromKey, origin]);

	// A hidden box loses its scroll position, so place the week each time it is shown.
	React.useEffect(() => {
		const scroller = scrollerRef.current;
		if (!scroller) return;
		const observer = new ResizeObserver(() => {
			if (scroller.getBoundingClientRect().width === 0) placed.current = null;
			else if (!placed.current) placeRef.current();
		});
		observer.observe(scroller);
		return () => observer.disconnect();
	}, []);

	React.useEffect(() => {
		if (!focusCursor.current) return;
		focusCursor.current = false;
		// The strip scrolls by whole weeks itself, so the browser must not.
		scrollerRef.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus({ preventScroll: true });
	});

	React.useEffect(() => () => clearTimeout(settle.current), []);

	const firstKey = isoDay(dayAt(from, first));
	const lastKey = isoDay(dayAt(from, last));
	React.useEffect(() => {
		if (last < first) return;
		visibleRef.current?.(dayAt(from, first), dayAt(from, last));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- the keys stand for the dates, which are new objects every render
	}, [firstKey, lastKey]);

	const handleScroll = () => {
		const reached = readFirst(scrollerRef.current, drawn);
		if (reached === null) return;
		const isDrawn = (index: number) => !isDrawable(index) || drawn.includes(index);
		if (!isDrawn(reached - WEEK) || !isDrawn(reached) || !isDrawn(reached + 2 * WEEK)) setNear(reached);
		clearTimeout(settle.current);
		settle.current = setTimeout(() => {
			const next = clampFirst(reached);
			setFirst(next);
			if (next !== first) setPaged("");
		}, 120);
	};

	// Show another week, from its first day by the locale.
	const page = (direction: 1 | -1) => {
		const start = weekStartIndex(from, first, weekStartsOn);
		// From the middle of a week, going back first shows the start of that week.
		const target = clampFirst(direction === 1 ? start + WEEK : start < first ? start : start - WEEK);
		if (target === first) return;
		setFirst(target);
		setCursor(target);
		setReasonFor(null);
		setPaged(format.range(dayAt(from, target), dayAt(from, target + WEEK - 1)));
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
		const start = weekStartIndex(from, tabStop, weekStartsOn);
		let target: number;
		if (event.key === "ArrowRight") target = tabStop + forward;
		else if (event.key === "ArrowLeft") target = tabStop - forward;
		else if (event.key === "PageDown") target = tabStop + WEEK;
		else if (event.key === "PageUp") target = tabStop - WEEK;
		else if (event.key === "Home") target = start;
		else if (event.key === "End") target = start + WEEK - 1;
		else return;
		event.preventDefault();
		target = Math.max(0, Math.min(target, total - 1));
		focusCursor.current = true;
		setCursor(target);
		setReasonFor(null);
		setPaged("");
		if (target < first || target >= first + WEEK) setFirst(weekOf(target));
	};

	const closedReason = (day: Date) => {
		const result = closed?.(day) ?? false;
		return { isClosed: result !== false && result !== "", reason: typeof result === "string" ? result : "" };
	};
	const reasonDay = reasonFor === null ? null : dayAt(from, reasonFor);
	const reason = reasonDay ? closedReason(reasonDay).reason : "";
	const atStart = first <= 0;
	const atEnd = first >= total - WEEK;

	return (
		<div ref={ref} className={cn("w-full min-w-0 text-foreground", className)}>
			<div className="flex min-h-[var(--control-height-md,2.5rem)] items-center gap-[var(--space-1,0.25rem)]">
				<div className="me-auto min-w-0 text-sm font-semibold first-letter:uppercase">
					{total > 0 ? format.months(dayAt(from, first), dayAt(from, last)) : null}
				</div>
				<span aria-live="polite" className="sr-only">
					{paged}
				</span>
				{total > WEEK ? (
					<>
						{/* Not `disabled`, which would drop the focus of the person who just pressed it. */}
						<Button
							variant="ghost"
							size="icon"
							aria-label={labels.previousWeek}
							aria-disabled={atStart || undefined}
							className="shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-30"
							onClick={() => page(-1)}
						>
							<Arrow d="m15 18-6-6 6-6" />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={labels.nextWeek}
							aria-disabled={atEnd || undefined}
							className="shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-30"
							onClick={() => page(1)}
						>
							<Arrow d="m9 18 6-6-6-6" />
						</Button>
					</>
				) : null}
			</div>
			<div
				ref={scrollerRef}
				onScroll={handleScroll}
				className="relative snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth [scrollbar-width:none] motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
			>
				<div
					role="grid"
					aria-colcount={Number.isFinite(total) ? total : -1}
					aria-label={ariaLabel}
					aria-labelledby={ariaLabelledby}
					onKeyDown={handleKeyDown}
				>
					<div role="row" className="flex">
						{drawn.map((index, order) => {
							const skipped = index - (drawn[order - 1] ?? origin - 1) - 1;
							const day = dayAt(from, index);
							const { isClosed, reason: why } = closedReason(day);
							const isSelected = index === selected;
							const isToday = index === todayIndex;
							const dayMark = mark?.(day);
							const closedText = why ? `${labels.closed}: ${why}` : labels.closed;
							const name = [format.full(day), isClosed && closedText, dayMark?.label].filter(Boolean).join(", ");
							return (
								<div
									key={isoDay(day)}
									role="gridcell"
									aria-selected={isSelected}
									aria-colindex={index + 1}
									data-day-index={index}
									className="shrink-0 snap-start"
									style={{ width: `${share}%`, marginInlineStart: skipped > 0 ? `${skipped * share}%` : undefined }}
								>
									<button
										type="button"
										tabIndex={index === tabStop ? 0 : -1}
										aria-pressed={isSelected}
										aria-current={isToday ? "date" : undefined}
										aria-disabled={isClosed || undefined}
										// Also when a screen reader moves the focus here: the keys go on from this day.
										onFocus={() => setCursor(index)}
										onClick={() => {
											setCursor(index);
											setReasonFor(isClosed && why ? index : null);
											if (!isClosed && !isSelected) setValue(day);
										}}
										// The whole cell can be hit; only the box inside is drawn.
										className={cn(
											"group relative block w-full p-1 focus-visible:outline-hidden",
											isClosed ? "cursor-not-allowed" : "cursor-pointer",
										)}
									>
										<span className="sr-only">{name}</span>
										<span
											aria-hidden="true"
											className={cn(
												"flex flex-col items-center gap-0.5 rounded-md border border-transparent py-[var(--space-2,0.5rem)]",
												"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
												"group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background",
												"forced-colors:group-focus-visible:[outline:2px_solid_CanvasText]",
												isClosed
													? "text-muted-foreground"
													: "group-hover:bg-accent group-hover:text-accent-foreground group-active:scale-[0.98] motion-reduce:group-active:scale-100",
												isToday && "border-input",
												isSelected &&
													"bg-primary text-primary-foreground shadow-sm group-hover:bg-primary group-hover:text-primary-foreground forced-colors:forced-color-adjust-none forced-colors:!bg-[Highlight] forced-colors:!text-[HighlightText]",
											)}
										>
											<span
												className={cn(
													"max-w-full truncate text-xs leading-4",
													!isSelected && "text-muted-foreground",
												)}
											>
												{format.weekday(day)}
											</span>
											<span
												className={cn(
													"text-base font-medium leading-6 tabular-nums",
													isClosed && "line-through",
													isToday && !isClosed && "underline decoration-2 underline-offset-4",
												)}
											>
												{format.dayOfMonth(day)}
											</span>
											{mark ? (
												<span className="flex h-4 items-center text-xs leading-4 tabular-nums">
													{dayMark ? (
														dayMark.count === undefined ? (
															<span className="size-1.5 rounded-full bg-current forced-colors:bg-[CanvasText]" />
														) : (
															format.count(dayMark.count)
														)
													) : null}
												</span>
											) : null}
										</span>
									</button>
								</div>
							);
						})}
						{/* Room for the days that are not drawn yet. */}
						<div
							aria-hidden="true"
							className="shrink-0"
							style={{ width: `${Math.max(0, extent - 1 - (drawn.at(-1) ?? extent)) * share}%` }}
						/>
					</div>
				</div>
			</div>
			{/* A tap on a closed day answers in words, for those who see the day but not its label. */}
			<p role="status" className={cn("px-1 text-sm text-muted-foreground", reason && "pt-[var(--space-1,0.25rem)]")}>
				{reasonDay && reason ? `${format.full(reasonDay)}: ${reason}` : null}
			</p>
		</div>
	);
}
