/**
 * Pure geometry and scale math behind the chart components. Nothing here
 * touches React or the DOM, so every edge case can be tested directly.
 */

/** Lower and upper bound of an axis. */
export type Domain = readonly [min: number, max: number];

/** A point in SVG units. */
export interface Point {
	/** Distance from the left edge. */
	x: number;
	/** Distance from the top edge. */
	y: number;
}

/** An axis range together with the values that get a gridline. */
export interface TickScale {
	/** The range, widened so that both ends are ticks. */
	domain: Domain;
	/** Evenly spaced tick values, ascending. */
	ticks: number[];
	/** Distance between two ticks. */
	step: number;
}

/** Position of one segment in a stack. */
export interface StackSegment {
	/** Value where the segment starts: the edge nearer zero. */
	from: number;
	/** Value where the segment ends: the edge farther from zero. */
	to: number;
}

/** One slice of a pie, with angles in radians clockwise from the top. */
export interface PieSlice {
	/** Position of the value in the input. */
	index: number;
	/** The value drawn. */
	value: number;
	/** Share of the whole, from 0 to 1. */
	fraction: number;
	/** Angle where the slice begins. */
	start: number;
	/** Angle where the slice ends. */
	end: number;
}

/** Bands of equal width, one per category. */
export interface BandScale {
	/** Width of one band. */
	step: number;
	/**
	 * Start of a band.
	 * @param index - Position of the category
	 * @returns The coordinate
	 */
	start: (index: number) => number;
	/**
	 * Middle of a band.
	 * @param index - Position of the category
	 * @returns The coordinate
	 */
	center: (index: number) => number;
	/**
	 * Find the band under a coordinate, clamped to the ends.
	 * @param position - The coordinate
	 * @returns The index of the band, or -1 without categories
	 */
	indexAt: (position: number) => number;
}

/**
 * Round to a precision that hides binary floating-point noise.
 * @param value - The number to clean
 * @param digits - Significant digits to keep
 * @returns The rounded number, never negative zero
 */
function clean(value: number, digits = 12): number {
	return Number(value.toPrecision(digits)) + 0;
}

/** Digits kept in a tick, enough for a time in milliseconds. */
const TICK_DIGITS = 15;

/** Range, relative to the largest value, below which values count as equal. */
const EQUAL_RANGE = 1e-12;

/**
 * Round a raw interval up to the next 1, 2 or 5 times a power of ten.
 * @param raw - The interval wanted, above zero
 * @returns The rounded interval
 */
export function niceStep(raw: number): number {
	const magnitude = 10 ** Math.floor(Math.log10(raw));
	const ratio = clean(raw / magnitude);
	const factor = ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10;
	return clean(factor * magnitude);
}

/**
 * Find the range that holds every value.
 * @param values - The values; anything not finite is ignored
 * @param includeZero - Stretch the range to contain zero
 * @returns A range whose ends always differ
 */
export function valueExtent(values: readonly number[], includeZero = true): Domain {
	let min = Number.POSITIVE_INFINITY;
	let max = Number.NEGATIVE_INFINITY;
	for (const value of values) {
		if (!Number.isFinite(value)) continue;
		if (value < min) min = value;
		if (value > max) max = value;
	}
	if (min > max) return [0, 1];
	if (includeZero) {
		min = Math.min(0, min);
		max = Math.max(0, max);
	}
	if (max - min > Math.max(Math.abs(min), Math.abs(max)) * EQUAL_RANGE) return [min, max];
	// One distinct value, or several that differ only by rounding: pad around it so that it sits inside the plot.
	const pad = min === 0 ? 1 : Math.abs(min) * 0.1;
	return min === 0 ? [0, 1] : [min - pad, max + pad];
}

/**
 * Choose round tick values that cover a range.
 * @param extent - The range of the data
 * @param target - About how many intervals to aim for
 * @returns The widened range and its ticks
 */
export function niceTicks(extent: Domain, target = 5): TickScale {
	const [min, max] = extent;
	const step = niceStep((max - min) / Math.max(1, target));
	const first = Math.floor(clean(min / step, TICK_DIGITS));
	const last = Math.ceil(clean(max / step, TICK_DIGITS));
	// Multiply rather than add, so that errors do not build up.
	const tickAt = (position: number): number => clean(position * step, TICK_DIGITS);
	return {
		domain: [tickAt(first), tickAt(last)],
		ticks: Array.from({ length: last - first + 1 }, (_, index) => tickAt(first + index)),
		step,
	};
}

/**
 * Build a function that maps a value to a coordinate.
 * @param domain - The range of values
 * @param range - The coordinates of the two ends, in either direction
 * @returns The mapping
 */
export function linearScale(domain: Domain, range: Domain): (value: number) => number {
	const span = domain[1] - domain[0];
	const size = range[1] - range[0];
	return (value) =>
		span === 0 ? range[0] + size / 2 : range[0] + ((value - domain[0]) / span) * size;
}

/**
 * Split a length into equal bands.
 * @param count - Number of categories
 * @param offset - Coordinate where the first band starts
 * @param length - Total length to split
 * @returns The bands
 */
export function bandScale(count: number, offset: number, length: number): BandScale {
	const step = count > 0 ? length / count : length;
	return {
		step,
		start: (index) => offset + index * step,
		center: (index) => offset + (index + 0.5) * step,
		indexAt: (position) =>
			count === 0 || step <= 0
				? -1
				: Math.min(count - 1, Math.max(0, Math.floor((position - offset) / step))),
	};
}

/**
 * Stack one category's values. Positive values pile up from zero and
 * negative ones pile down, so segments never overlap.
 * @param values - One value per series, null where missing
 * @returns One segment per series, null where missing
 */
export function stackValues(values: readonly (number | null)[]): (StackSegment | null)[] {
	let positive = 0;
	let negative = 0;
	return values.map((value) => {
		if (value === null) return null;
		const from = value < 0 ? negative : positive;
		const to = clean(from + value);
		if (value < 0) negative = to;
		else positive = to;
		return { from, to };
	});
}

/**
 * Join points with straight lines, leaving a gap at each null.
 * @param points - The points, null where a value is missing
 * @returns SVG path data
 */
export function linePath(points: readonly (Point | null)[]): string {
	let path = "";
	let drawing = false;
	for (const point of points) {
		if (point) path += `${drawing ? "L" : "M"}${clean(point.x)} ${clean(point.y)}`;
		drawing = point !== null;
	}
	return path;
}

/**
 * Fill between two edges, leaving a gap at each null.
 * @param upper - The edge that carries the values
 * @param lower - The opposite edge, the same length as `upper`
 * @returns SVG path data
 */
export function areaPath(
	upper: readonly (Point | null)[],
	lower: readonly (Point | null)[],
): string {
	let path = "";
	let top: Point[] = [];
	let bottom: Point[] = [];
	const flush = (): void => {
		if (top.length > 1) path += `${linePath([...top, ...bottom.reverse()])}Z`;
		top = [];
		bottom = [];
	};
	upper.forEach((point, index) => {
		const base = lower[index];
		if (point && base) {
			top.push(point);
			bottom.push(base);
		} else {
			flush();
		}
	});
	flush();
	return path;
}

/**
 * Draw a bar with its far end rounded and its base square.
 * @param from - Coordinate of the base along the value axis
 * @param to - Coordinate of the end along the value axis
 * @param cross - Start of the bar on the category axis
 * @param thickness - Size of the bar on the category axis
 * @param radius - Corner radius, reduced when the bar is too small for it
 * @param horizontal - Whether values run along x
 * @returns SVG path data
 */
export function barPath(
	from: number,
	to: number,
	cross: number,
	thickness: number,
	radius: number,
	horizontal: boolean,
): string {
	const r = Math.max(0, Math.min(radius, Math.abs(to - from), thickness / 2));
	const inner = to > from ? to - r : to + r;
	const far = cross + thickness;
	const corners: [along: number, across: number][] = [
		[from, cross],
		[inner, cross],
		[to, cross],
		[to, cross + r],
		[to, far - r],
		[to, far],
		[inner, far],
		[from, far],
	];
	const [a, b, c, d, e, f, g, h] = corners.map(([along, across]) =>
		horizontal ? `${clean(along)} ${clean(across)}` : `${clean(across)} ${clean(along)}`,
	);
	return `M${a}L${b}Q${c} ${d}L${e}Q${f} ${g}L${h}Z`;
}

/**
 * Turn values into pie slices. Values that are not above zero have no
 * area, so they are left out.
 * @param values - One value per category
 * @returns The slices, in input order, starting at the top
 */
export function pieSlices(values: readonly (number | null)[]): PieSlice[] {
	const drawn = values.flatMap((value, index) =>
		value !== null && Number.isFinite(value) && value > 0 ? [{ value, index }] : [],
	);
	const total = drawn.reduce((sum, { value }) => sum + value, 0);
	let before = 0;
	return drawn.map(({ value, index }) => {
		const start = (before / total) * Math.PI * 2;
		before += value;
		return {
			index,
			value,
			fraction: value / total,
			start,
			end: (before / total) * Math.PI * 2,
		};
	});
}

/**
 * Find the point at an angle on a circle.
 * @param center - X and y of the center, which are equal
 * @param radius - Distance from the center
 * @param angle - Radians clockwise from the top
 * @returns The point
 */
export function polarPoint(center: number, radius: number, angle: number): Point {
	return {
		x: clean(center + radius * Math.sin(angle)),
		y: clean(center - radius * Math.cos(angle)),
	};
}

/**
 * Draw a pie slice, or a ring segment when there is an inner radius.
 * @param center - X and y of the center, which are equal
 * @param inner - Inner radius, 0 for a pie
 * @param outer - Outer radius
 * @param start - Angle where the slice begins
 * @param end - Angle where the slice ends
 * @param gap - Space to leave between neighbors, in SVG units
 * @returns SVG path data, to be filled with the even-odd rule
 */
export function arcPath(
	center: number,
	inner: number,
	outer: number,
	start: number,
	end: number,
	gap = 0,
): string {
	if (end - start >= Math.PI * 2 - 1e-6) {
		// An arc whose ends meet draws nothing, so a full circle needs two halves.
		return [outer, inner]
			.filter((radius) => radius > 0)
			.map((radius) => {
				const top = polarPoint(center, radius, 0);
				const bottom = polarPoint(center, radius, Math.PI);
				return `M${top.x} ${top.y}A${radius} ${radius} 0 1 1 ${bottom.x} ${bottom.y}A${radius} ${radius} 0 1 1 ${top.x} ${top.y}Z`;
			})
			.join("");
	}
	/**
	 * Angle to trim from each side at a radius, so that the gap has parallel
	 * edges. Never more than a third of the slice, or thin ones would vanish.
	 * @param radius - The radius being trimmed
	 * @returns The angle in radians
	 */
	const trim = (radius: number): number =>
		radius <= 0 ? 0 : Math.min(gap / 2 / radius, (end - start) / 3);
	const large = end - start > Math.PI ? 1 : 0;
	const a = polarPoint(center, outer, start + trim(outer));
	const b = polarPoint(center, outer, end - trim(outer));
	const c = polarPoint(center, inner, end - trim(inner));
	const d = polarPoint(center, inner, start + trim(inner));
	const back = inner > 0 ? `L${c.x} ${c.y}A${inner} ${inner} 0 ${large} 0 ${d.x} ${d.y}` : `L${c.x} ${c.y}`;
	return `M${a.x} ${a.y}A${outer} ${outer} 0 ${large} 1 ${b.x} ${b.y}${back}Z`;
}

/** Average width of a character relative to the font size, on the generous side. */
const CHARACTER_RATIO = 0.6;

/**
 * Estimate how wide text renders, without measuring the DOM.
 * @param text - The text
 * @param fontSize - Font size in SVG units
 * @returns The width in SVG units
 */
export function estimateTextWidth(text: string, fontSize: number): number {
	return [...text].length * fontSize * CHARACTER_RATIO;
}

/**
 * Shorten text to fit a width, ending it with an ellipsis.
 * @param text - The text
 * @param width - Space available in SVG units
 * @param fontSize - Font size in SVG units
 * @returns The text, shortened when needed
 */
export function fitText(text: string, width: number, fontSize: number): string {
	if (estimateTextWidth(text, fontSize) <= width) return text;
	const room = Math.max(1, Math.floor(width / (fontSize * CHARACTER_RATIO)) - 1);
	return `${[...text].slice(0, room).join("").trimEnd()}…`;
}

/**
 * Decide how many categories each axis label stands for, so that labels
 * do not collide.
 * @param widest - Width of the widest label
 * @param step - Distance between two categories
 * @param gap - Smallest space between two labels
 * @returns 1 to label every category, 2 for every other one, and so on
 */
export function labelInterval(widest: number, step: number, gap = 8): number {
	return step > 0 ? Math.max(1, Math.ceil((widest + gap) / step)) : 1;
}

/** A label on the category axis. */
export interface AxisLabel {
	/** Position of the category. */
	index: number;
	/** Coordinate of the middle of the category. */
	at: number;
	/** Width of the text. */
	width: number;
}

/**
 * Turn labels at the edges inward, so that they are not cut off, and drop
 * those that this brings too close to the label before them.
 * @param labels - The labels, in order
 * @param limit - Width of the chart
 * @param gap - Smallest space between two labels
 * @returns The labels that fit, with their left edge
 */
export function placeLabels(
	labels: readonly AxisLabel[],
	limit: number,
	gap = 8,
): (AxisLabel & { left: number })[] {
	let end = Number.NEGATIVE_INFINITY;
	return labels.flatMap((label) => {
		const left = Math.max(0, Math.min(limit - label.width, label.at - label.width / 2));
		// The small allowance is for rounding.
		if (left < end + gap - 1e-6) return [];
		end = left + label.width;
		return [{ ...label, left }];
	});
}

/**
 * Build the number format for axis ticks: enough decimals to tell two ticks
 * apart, and short forms such as 20K once the axis reaches 10,000.
 * @param scale - The ticks being labeled
 * @param base - The format the chart uses for values
 * @returns Options for `Intl.NumberFormat`
 */
export function tickFormat(
	scale: TickScale,
	base: Intl.NumberFormatOptions = {},
): Intl.NumberFormatOptions {
	const largest = Math.max(Math.abs(scale.domain[0]), Math.abs(scale.domain[1]));
	const compact =
		base.notation === "compact" || (largest >= 10_000 && scale.step >= largest / 50);
	const factor = base.style === "percent" ? 100 : 1;
	// Compact text counts in thousands, millions and so on.
	const unit = compact ? 1000 ** Math.max(0, Math.floor(Math.log10(largest * factor) / 3)) : 1;
	const shown = (scale.step * factor) / unit;
	const decimals = Math.min(20, Math.max(0, -Math.floor(Math.log10(shown) + 1e-9)));
	return {
		...base,
		...(compact ? { notation: "compact" } : {}),
		minimumFractionDigits: 0,
		// Some languages count in larger units than thousands, so keep at least two.
		maximumFractionDigits: compact ? Math.max(2, decimals) : decimals,
	};
}
