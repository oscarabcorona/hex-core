import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Options shared by {@link formatNumber} and {@link NumberFormatter}. */
export interface FormatNumberOptions {
	/** How to present the value. Defaults to `number`. */
	format?: "number" | "currency" | "percent" | "compact" | "unit" | "bytes";
	/** BCP 47 locale. Fixed to `en-US` by default so server and browser agree. */
	locale?: string;
	/** ISO 4217 code for `format="currency"`. Defaults to `USD`. */
	currency?: string;
	/** Intl unit such as `kilometer` or `kilometer-per-hour` for `format="unit"`. Without it the value is a plain number. */
	unit?: string;
	/** Length of the unit name for `format="unit"`. Defaults to `short`. */
	unitDisplay?: "short" | "narrow" | "long";
	/** Fewest decimals to show. */
	minimumFractionDigits?: number;
	/** Most decimals to keep. */
	maximumFractionDigits?: number;
	/** When to show the sign. Use `exceptZero` for a change. Defaults to `auto`. */
	signDisplay?: "auto" | "always" | "exceptZero" | "never";
	/** Count bytes in steps of 1,024 (KiB, MiB) instead of 1,000 (kB, MB). */
	binary?: boolean;
}

const DECIMAL_BYTES = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"] as const;
const BINARY_BYTES = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"] as const;

/**
 * Scale a byte count to the largest unit that keeps it at 1 or more.
 * @param value - Number of bytes
 * @param locale - BCP 47 locale
 * @param binary - Use steps of 1,024
 * @param digits - Fraction digit limits and sign display
 * @returns The formatted size
 */
function formatBytes(
	value: number,
	locale: string,
	binary: boolean,
	digits: Intl.NumberFormatOptions,
): string {
	const base = binary ? 1024 : 1000;
	const last = DECIMAL_BYTES.length - 1;
	const maximumFractionDigits =
		digits.maximumFractionDigits ?? Math.max(1, digits.minimumFractionDigits ?? 0);
	let scaled = value;
	let step = 0;
	// Compare the rounded size, so 999,999 bytes reads 1 MB and not 1,000 kB.
	while (step < last && Math.abs(Number(scaled.toFixed(maximumFractionDigits))) >= base) {
		scaled /= base;
		step += 1;
	}
	const options = { ...digits, maximumFractionDigits };
	if (binary) {
		return `${new Intl.NumberFormat(locale, options).format(scaled)}\u00a0${BINARY_BYTES[step]}`;
	}
	return new Intl.NumberFormat(locale, {
		...options,
		style: "unit",
		unit: DECIMAL_BYTES[step],
		unitDisplay: step === 0 ? "long" : "short",
	}).format(scaled);
}

/**
 * Format a number as text, for places that need a string such as an
 * `aria-label`. {@link NumberFormatter} renders the same output.
 * @param value - The number to format
 * @param options - Presentation, locale and precision
 * @returns The formatted text
 * @throws {RangeError} When the locale, currency or unit is not valid
 * @example
 * ```ts
 * formatNumber(1234.5, { format: "currency" }); // "$1,234.50"
 * ```
 */
export function formatNumber(value: number | bigint, options: FormatNumberOptions = {}): string {
	const {
		format = "number",
		locale = "en-US",
		currency = "USD",
		unit,
		unitDisplay = "short",
		minimumFractionDigits,
		maximumFractionDigits,
		signDisplay,
		binary = false,
	} = options;
	const digits: Intl.NumberFormatOptions = {
		minimumFractionDigits,
		maximumFractionDigits,
		signDisplay,
	};
	let text: string;
	if (format === "bytes") {
		text = formatBytes(Number(value), locale, binary, digits);
	} else {
		const presentation: Intl.NumberFormatOptions = {};
		if (format === "currency") Object.assign(presentation, { style: "currency", currency });
		if (format === "percent") presentation.style = "percent";
		if (format === "compact") presentation.notation = "compact";
		if (format === "unit" && unit) Object.assign(presentation, { style: "unit", unit, unitDisplay });
		text = new Intl.NumberFormat(locale, { ...digits, ...presentation }).format(value);
	}
	// ICU versions disagree on narrow and regular no-break spaces, which would
	// make server and browser text differ.
	return text.replaceAll("\u202f", "\u00a0");
}

/** Props for {@link NumberFormatter}. */
export interface NumberFormatterProps
	extends Omit<React.HTMLAttributes<HTMLDataElement>, "children">,
		FormatNumberOptions {
	/** Forwarded ref onto the `data` element. Needs React 19. */
	ref?: React.Ref<HTMLDataElement>;
	/** The number to show. For `percent`, 0.25 is 25%. */
	value: number | bigint | null | undefined;
	/** Shown when the value is missing or not finite. Defaults to an em dash. */
	fallback?: React.ReactNode;
}

/**
 * A formatted number that reads the same on the server and in the browser.
 * @returns A `data` element whose `value` attribute keeps the raw number.
 */
export function NumberFormatter({
	value,
	fallback = "—",
	format,
	locale,
	currency,
	unit,
	unitDisplay,
	minimumFractionDigits,
	maximumFractionDigits,
	signDisplay,
	binary,
	className,
	ref,
	...props
}: NumberFormatterProps) {
	const classes = cn("tabular-nums", className);
	const missing =
		value === null || value === undefined || (typeof value === "number" && !Number.isFinite(value));
	if (missing) {
		return (
			<data ref={ref} value="" className={classes} {...props}>
				{fallback}
			</data>
		);
	}
	return (
		<data ref={ref} value={String(value)} className={classes} {...props}>
			{formatNumber(value, {
				format,
				locale,
				currency,
				unit,
				unitDisplay,
				minimumFractionDigits,
				maximumFractionDigits,
				signDisplay,
				binary,
			})}
		</data>
	);
}
