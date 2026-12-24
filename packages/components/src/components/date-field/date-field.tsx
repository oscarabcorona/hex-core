"use client";

import * as React from "react";
import {
	DateFormInput,
	DateSegmentInput,
	dateFieldName,
	isoDay,
	useDateState,
} from "../../_shared/date-control.js";
import { cn } from "../../lib/utils.js";

/** The three editable parts of a date. */
export type DateFieldSegment = "year" | "month" | "day";

/** Props for the DateField component. */
export interface DateFieldProps {
	/** Controlled date. Pass `null` for an empty field; leave undefined for uncontrolled use. */
	value?: Date | null;
	/** Starting date when uncontrolled. A form reset returns to it. */
	defaultValue?: Date | null;
	/**
	 * Called with a complete date inside `min` / `max`, or with `null` as soon as
	 * the field stops holding one. Dates are local midnight.
	 */
	onValueChange?: (value: Date | null) => void;
	/** Earliest allowed day. The time of day is ignored. */
	min?: Date;
	/** Latest allowed day. The time of day is ignored. */
	max?: Date;
	/** BCP 47 locale that decides segment order, separators and segment names. */
	locale?: string;
	/** Placeholder text per segment. Translate these together with `locale`. */
	placeholders?: Partial<Record<DateFieldSegment, string>>;
	/** Disable every segment and leave the field out of form submission. */
	disabled?: boolean;
	/** Show the date without letting the user change it. */
	readOnly?: boolean;
	/** Block form submission while the field is empty. */
	required?: boolean;
	/** Form field name. Submits the date as `YYYY-MM-DD`. */
	name?: string;
	/** Id of the form that owns the field, when it is rendered outside that form. */
	form?: string;
	/** Browser validation message for an incomplete, impossible or out-of-range date. */
	validationMessage?: string;
	/** Id of the first segment, so a `<label htmlFor>` click focuses it. */
	id?: string;
	/** Extra class names on the field frame. */
	className?: string;
	/** Ref to the field frame. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Accessible name of the whole field. */
	"aria-label"?: string;
	/** Id of a visible label that names the whole field. */
	"aria-labelledby"?: string;
	/** Id of hint or error text. */
	"aria-describedby"?: string;
	/** Mark the field invalid from outside, such as a server error. */
	"aria-invalid"?: boolean;
}

type DateDraft = Record<DateFieldSegment, number | null>;

const EMPTY_DRAFT: DateDraft = { year: null, month: null, day: null };
const DEFAULT_PLACEHOLDERS: Record<DateFieldSegment, string> = {
	year: "yyyy",
	month: "mm",
	day: "dd",
};
const MIN_YEAR = 1000;
const MAX_YEAR = 9999;

/**
 * Days in a month (1-12). An unknown month has 31, an unknown year allows Feb 29.
 * @returns 28 to 31
 */
function daysInMonth(year: number | null, month: number | null): number {
	return month === null ? 31 : new Date(year ?? 2000, month, 0).getDate();
}

/**
 * Split a date into segments.
 * @returns The segments, all null without a date
 */
function toDraft(date: Date | null): DateDraft {
	if (!date) return EMPTY_DRAFT;
	return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/**
 * Build the date, or null when a segment is empty or the day does not exist.
 * @returns Local midnight, or null
 */
function draftToDate({ year, month, day }: DateDraft): Date | null {
	if (year === null || month === null || day === null) return null;
	return day > daysInMonth(year, month) ? null : new Date(year, month - 1, day);
}

/**
 * Complete a two-digit year: at most 20 years ahead of today, otherwise in the
 * past. It moves a century when that brings it back inside the limits.
 * @returns The four-digit year
 */
function expandYear(typed: number, min: Date | undefined, max: Date | undefined): number {
	const now = new Date().getFullYear();
	let year = now - (now % 100) + typed;
	if (year > now + 20) year -= 100;
	else if (year <= now - 80) year += 100;
	if (max && year > max.getFullYear()) return year - 100;
	return min && year < min.getFullYear() ? year + 100 : year;
}

type DateFieldPart = { literal: string } | { segment: DateFieldSegment };

/** Invisible direction marks some locales put around separators. */
const DIRECTION_MARKS = /[\u200e\u200f\u061c]/g;

/**
 * Segments and separators in the order the locale writes them.
 * @returns The parts, and whether they follow the direction of the page. Only
 *   dates with direction marks do; "24.12.2026" reads left to right in Hebrew too
 */
function localeLayout(locale: string): { parts: DateFieldPart[]; followsPage: boolean } {
	const formatter = new Intl.DateTimeFormat(locale, {
		calendar: "gregory",
		numberingSystem: "latn",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	});
	const parts: DateFieldPart[] = [];
	let followsPage = false;
	for (const { type, value } of formatter.formatToParts(new Date(2026, 11, 24))) {
		if (type === "year" || type === "month" || type === "day") {
			parts.push({ segment: type });
		} else if (type === "literal") {
			const plain = value.replace(DIRECTION_MARKS, "");
			if (plain !== value) followsPage = true;
			const literal = plain.trim();
			if (literal) parts.push({ literal });
		}
	}
	return { parts, followsPage };
}

/**
 * Read a pasted date: year first, or in the order of the field, with a
 * four-digit year.
 * @returns The date, or null when the text is not such a date
 */
function parseDate(text: string, parts: DateFieldPart[]): Date | null {
	const iso = /^\s*(\d{4})-(\d{2})-(\d{2})/.exec(text);
	const match = iso ?? /^\D*(\d{1,4})\D+(\d{1,4})\D+(\d{1,4})\D*$/.exec(text);
	if (!match) return null;
	const groups = match.slice(1);
	const order: DateFieldSegment[] =
		groups[0]?.length === 4
			? ["year", "month", "day"]
			: parts.flatMap((part) => ("segment" in part ? [part.segment] : []));
	const draft = { ...EMPTY_DRAFT };
	for (const [index, segment] of order.entries()) {
		const digits = groups[index] ?? "";
		if (segment === "year" ? digits.length !== 4 : digits.length > 2) return null;
		draft[segment] = Number(digits);
	}
	const { month, day } = draft;
	return month && day && month <= 12 ? draftToDate(draft) : null;
}

/**
 * Typed date entry split into month, day and year spinbuttons, in the order the
 * locale writes them.
 *
 * Digits type a value and move on when it is complete; Up and Down change it;
 * Left and Right move between segments. Pasting `YYYY-MM-DD`,
 * or a date in the order of the field, fills every segment.
 * A two-digit year is completed on leaving it: 26 becomes 2026, and a year more
 * than 20 years ahead goes to the past century.
 * @returns A group of three spinbuttons.
 * @example
 * ```tsx
 * <DateField aria-label="Start date" name="start" defaultValue={new Date(2026, 11, 24)} />
 * ```
 */
function DateField({
	value,
	defaultValue = null,
	onValueChange,
	min,
	max,
	locale = "en-US",
	placeholders,
	disabled,
	readOnly,
	required,
	name,
	form,
	validationMessage = "Enter a complete date in the allowed range.",
	id,
	className,
	ref,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	"aria-describedby": ariaDescribedby,
	"aria-invalid": ariaInvalid,
}: DateFieldProps) {
	const [current, setCurrent, resetCurrent] = useDateState(value, defaultValue, onValueChange);
	const currentKey = isoDay(current);
	const [draft, setDraft] = React.useState(() => toDraft(current));
	const [syncedKey, setSyncedKey] = React.useState(currentKey);
	const groupRef = React.useRef<HTMLDivElement>(null);

	// The value changed from outside, so the segments follow it. A half-typed date
	// also has no value, but there the keys match and the segments stay.
	if (currentKey !== syncedKey) {
		setSyncedKey(currentKey);
		setDraft(toDraft(current));
	}

	const minKey = isoDay(min);
	const maxKey = isoDay(max);
	const inRange = (date: Date) => {
		const key = isoDay(date);
		return (!minKey || key >= minKey) && (!maxKey || key <= maxKey);
	};
	const clamp = (date: Date) => {
		const key = isoDay(date);
		if (min && key < minKey) return min;
		return max && key > maxKey ? max : date;
	};

	const apply = (next: DateDraft) => {
		const date = draftToDate(next);
		const valid = date && inRange(date) ? date : null;
		const key = isoDay(valid);
		setDraft(next);
		setSyncedKey(key);
		if (key !== currentKey) setCurrent(valid);
	};

	const applyStep = (next: DateDraft) => {
		const day =
			next.day === null ? null : Math.min(next.day, daysInMonth(next.year, next.month));
		const date = draftToDate({ ...next, day });
		apply(date ? toDraft(clamp(date)) : { ...next, day });
	};

	const reset = () => {
		const next = value === undefined ? defaultValue : value;
		setDraft(toDraft(next));
		setSyncedKey(isoDay(next));
		resetCurrent();
	};

	const focusFirst = () => {
		groupRef.current?.querySelector<HTMLElement>("[data-segment]")?.focus();
	};

	const touched = draft.year !== null || draft.month !== null || draft.day !== null;
	const complete = draft.year !== null && draft.month !== null && draft.day !== null;
	const date = draftToDate(draft);
	const usable = date !== null && inRange(date);
	const invalid = ariaInvalid || (complete && !usable);

	const limits: Record<
		DateFieldSegment,
		{ min: number; max: number; typeMax?: number; digits: number; pageStep: number }
	> = {
		year: { min: MIN_YEAR, max: MAX_YEAR, digits: 4, pageStep: 10 },
		month: { min: 1, max: 12, digits: 2, pageStep: 3 },
		// Typing Feb 31 is kept and marked invalid instead of becoming another day.
		day: {
			min: 1,
			max: daysInMonth(draft.year, draft.month),
			typeMax: 31,
			digits: 2,
			pageStep: 7,
		},
	};
	const { parts, followsPage } = React.useMemo(() => localeLayout(locale), [locale]);
	const firstSegment = parts.findIndex((part) => "segment" in part);
	const monthName =
		draft.month === null
			? undefined
			: `${draft.month}, ${new Intl.DateTimeFormat(locale, { calendar: "gregory", month: "long" }).format(new Date(2026, draft.month - 1, 1))}`;

	return (
		<div
			ref={ref}
			role="group"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby}
			aria-describedby={ariaDescribedby}
			data-invalid={invalid || undefined}
			data-disabled={disabled || undefined}
			onClick={(event) => {
				const target = event.target;
				if (target instanceof Element && !target.closest("[data-segment]")) focusFirst();
			}}
			onPaste={(event) => {
				if (disabled || readOnly) return;
				const text = event.clipboardData.getData("text");
				const pasted = parseDate(text, parts);
				// More than one number does not fit in a segment, so nothing changes.
				if (pasted || /\p{Nd}\P{Nd}+\p{Nd}|\p{Nd}{5}/u.test(text)) event.preventDefault();
				if (pasted) apply(toDraft(pasted));
			}}
			className={cn(
				"relative inline-flex h-[var(--control-height-md,2.5rem)] cursor-text items-center rounded-md border border-input bg-background px-[var(--space-2,0.5rem)] text-base md:text-sm",
				"shadow-sm inset-ring-1 inset-ring-foreground/[0.06] hover:shadow-md",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
				"focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
				"data-[invalid]:border-destructive data-[invalid]:inset-ring-destructive data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
				className,
			)}
		>
			<div
				ref={groupRef}
				data-segment-group=""
				dir={followsPage ? undefined : "ltr"}
				className="flex items-center"
			>
				{parts.map((part, index) => {
					if ("literal" in part) {
						return (
							<span key={index} aria-hidden="true" className="text-muted-foreground">
								{part.literal}
							</span>
						);
					}
					const { segment } = part;
					return (
						<DateSegmentInput
							key={segment}
							{...limits[segment]}
							id={index === firstSegment ? id : undefined}
							label={dateFieldName(locale, segment)}
							value={draft[segment]}
							valueText={segment === "month" ? monthName : undefined}
							placeholder={placeholders?.[segment] ?? DEFAULT_PLACEHOLDERS[segment]}
							wrap={segment !== "year"}
							expand={segment === "year" ? (typed) => expandYear(typed, min, max) : undefined}
							getStart={() => toDraft(clamp(new Date()))[segment] ?? limits[segment].min}
							disabled={disabled}
							readOnly={readOnly}
							required={required}
							invalid={invalid}
							describedBy={ariaDescribedby}
							onType={(next) => apply({ ...draft, [segment]: next })}
							onStep={(next) => applyStep({ ...draft, [segment]: next })}
						/>
					);
				})}
			</div>
			{name || required ? (
				<DateFormInput
					name={name}
					form={form}
					value={isoDay(current)}
					required={required && !readOnly}
					disabled={disabled}
					error={touched && !usable ? validationMessage : ""}
					onFocusRequest={focusFirst}
					onReset={reset}
				/>
			) : null}
		</div>
	);
}

export { DateField };
