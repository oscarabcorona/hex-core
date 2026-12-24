/**
 * How many leading items fit in one row, leaving room for the overflow button
 * whenever some do not.
 *
 * Depends only on measured sizes and never on the current count, so measuring
 * and rendering cannot chase each other.
 * @param itemWidths - Width of every item, in order
 * @param available - Width of the row
 * @param gap - Space between two items
 * @param indicatorWidth - Widest the overflow button can get
 * @returns Number of items to show, from 0 to all of them
 * @example
 * fitCount([50, 50, 50], 120, 0, 20)
 * // → 2
 */
export function fitCount(
	itemWidths: readonly number[],
	available: number,
	gap: number,
	indicatorWidth: number,
): number {
	let used = 0;
	let withIndicator = 0;
	for (const [index, width] of itemWidths.entries()) {
		used += width + (index > 0 ? gap : 0);
		if (used + gap + indicatorWidth <= available) withIndicator = index + 1;
	}
	return used <= available ? itemWidths.length : withIndicator;
}
