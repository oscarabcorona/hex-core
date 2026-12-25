import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

const watermarkLayerVariants = cva("absolute inset-0 select-none [print-color-adjust:exact]", {
	variants: {
		placement: {
			over: "z-10",
			behind: "-z-10",
		},
		intensity: {
			subtle: "bg-foreground/[0.06]",
			medium: "bg-foreground/[0.12]",
			strong: "bg-foreground/20",
		},
	},
	defaultVariants: { placement: "over", intensity: "medium" },
});

const XML_ENTITIES: ReadonlyMap<string, string> = new Map([
	["&", "&amp;"],
	["<", "&lt;"],
	[">", "&gt;"],
]);

/**
 * Make text safe to place in an SVG document. Control characters and broken
 * surrogate pairs are not valid XML and would stop the whole image rendering.
 * @param text - Any text
 * @returns Escaped text
 */
function escapeXml(text: string): string {
	return text
		.replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, " ")
		.replace(/[&<>]/g, (character) => XML_ENTITIES.get(character) ?? character);
}

/**
 * Estimate the width of a line, since text cannot be measured on the server.
 * @param line - One line of text
 * @param fontSize - Font size in pixels
 * @returns A width in pixels, rounded up in favor of not clipping
 */
function estimateWidth(line: string, fontSize: number): number {
	let ems = 0;
	// Scripts from U+1100 up, such as CJK, are about one em wide.
	for (const character of line) ems += (character.codePointAt(0) ?? 0) >= 0x1100 ? 1.05 : 0.68;
	return ems * fontSize;
}

/**
 * Draw one repeat of the watermark.
 * @param lines - Lines of text
 * @param fontSize - Font size in pixels
 * @param rotate - Angle in degrees
 * @param gap - Space between repeats in pixels
 * @returns A CSS `url()` holding an SVG tile
 */
function watermarkTile(lines: readonly string[], fontSize: number, rotate: number, gap: number): string {
	const lineHeight = fontSize * 1.4;
	const textWidth = Math.max(...lines.map((line) => estimateWidth(line, fontSize)), fontSize);
	const textHeight = lineHeight * lines.length;
	const angle = (rotate * Math.PI) / 180;
	const sin = Math.abs(Math.sin(angle));
	const cos = Math.abs(Math.cos(angle));
	const width = Math.round(textWidth * cos + textHeight * sin + gap);
	const height = Math.round(textWidth * sin + textHeight * cos + gap);
	const text = lines
		.map((line, index) => {
			const y = Math.round((index - (lines.length - 1) / 2) * lineHeight);
			return `<text y="${y}">${escapeXml(line)}</text>`;
		})
		.join("");
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g transform="translate(${width / 2} ${height / 2}) rotate(${rotate})" font-family="sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central">${text}</g></svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Props for {@link Watermark}. */
export interface WatermarkProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof watermarkLayerVariants> {
	/** Forwarded ref onto the wrapper. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Text to repeat. An array makes one line per entry. */
	text: string | readonly string[];
	/** Angle in degrees. Defaults to -22. */
	rotate?: number;
	/** Space between repeats in pixels. Defaults to 64. */
	gap?: number;
	/** Text size in pixels. Defaults to 16. */
	fontSize?: number;
}

/**
 * Repeats text over or behind its children.
 *
 * It is decoration and a deterrent, not a security control: anyone can remove
 * it with the browser's tools.
 * @returns A wrapper with the content and a hidden, click-through layer.
 */
export function Watermark({
	text,
	rotate = -22,
	gap = 64,
	fontSize = 16,
	placement,
	intensity,
	className,
	children,
	ref,
	...props
}: WatermarkProps) {
	const lines = typeof text === "string" ? [text] : text;
	// The tile is a mask over a token color, so the text follows the theme.
	const tile = watermarkTile(lines, fontSize, rotate, gap);
	return (
		<div ref={ref} className={cn("relative isolate overflow-hidden", className)} {...props}>
			{children}
			<div
				aria-hidden="true"
				className={watermarkLayerVariants({ placement, intensity })}
				style={{ pointerEvents: "none", maskImage: tile, WebkitMaskImage: tile }}
			/>
		</div>
	);
}
