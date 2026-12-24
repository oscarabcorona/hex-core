import * as React from "react";
import { cn } from "../../lib/utils.js";

/** A run of text, and whether it matched a term. */
interface TextSegment {
	text: string;
	match: boolean;
}

/**
 * Split text into matched and unmatched runs. Terms are literal text, and
 * overlapping matches ("abc" for "ab" and "bc") join into one run.
 * @param text - Text to search
 * @param terms - Terms to find; blank ones are ignored
 * @param caseSensitive - Whether letter case must match
 * @returns Runs that concatenate back to `text`
 */
function splitMatches(text: string, terms: readonly string[], caseSensitive: boolean): TextSegment[] {
	const ranges = terms
		.map((term) => term.trim())
		.filter((term) => term !== "")
		.flatMap((term) => {
			const literal = term.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
			return [...text.matchAll(new RegExp(literal, caseSensitive ? "gu" : "giu"))].map((found) => ({
				start: found.index,
				end: found.index + found[0].length,
			}));
		})
		.sort((a, b) => a.start - b.start);

	const segments: TextSegment[] = [];
	let cursor = 0;
	let index = 0;
	while (index < ranges.length) {
		const { start } = ranges[index];
		let { end } = ranges[index];
		index += 1;
		while (index < ranges.length && ranges[index].start <= end) {
			end = Math.max(end, ranges[index].end);
			index += 1;
		}
		if (start > cursor) segments.push({ text: text.slice(cursor, start), match: false });
		segments.push({ text: text.slice(start, end), match: true });
		cursor = end;
	}
	if (cursor < text.length) segments.push({ text: text.slice(cursor), match: false });
	return segments;
}

/** Props for {@link Highlight}. */
export interface HighlightProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
	/** Forwarded ref onto the wrapping span. */
	ref?: React.Ref<HTMLSpanElement>;
	/** The plain text to search in. */
	children: string;
	/** Term or terms to mark. Matched as literal text, never as a pattern. */
	query: string | readonly string[];
	/** Match letter case exactly. Defaults to false. */
	caseSensitive?: boolean;
	/** Additional classes for each `mark`. */
	markClassName?: string;
}

/**
 * Marks every occurrence of the given terms in a string.
 * @returns A span with each match in a `mark` element.
 * @example
 * ```tsx
 * <Highlight query={["press", "key"]}>Press any key</Highlight>
 * ```
 */
export function Highlight({
	children,
	query,
	caseSensitive = false,
	markClassName,
	ref,
	...props
}: HighlightProps) {
	const terms = typeof query === "string" ? [query] : query;
	return (
		<span ref={ref} {...props}>
			{splitMatches(children, terms, caseSensitive).map((segment, index) =>
				segment.match ? (
					<mark
						key={index}
						className={cn(
							"rounded-sm bg-[hsl(var(--chart-4,var(--primary))/0.35)] px-0.5 text-foreground",
							markClassName,
						)}
					>
						{segment.text}
					</mark>
				) : (
					segment.text
				),
			)}
		</span>
	);
}
