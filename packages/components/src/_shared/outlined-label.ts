/**
 * Props of an SVG `<text>` that sits on a chart color, and may be wider than
 * its shape. An opaque outline in the page color goes around the text, so it
 * reads the same on every hue, on a pale tint and on the page itself.
 */
export const OUTLINED_LABEL = {
	fill: "hsl(var(--foreground))",
	style: {
		pointerEvents: "none",
		paintOrder: "stroke",
		stroke: "hsl(var(--background))",
		strokeWidth: 3,
		strokeLinejoin: "round",
	},
} as const;
