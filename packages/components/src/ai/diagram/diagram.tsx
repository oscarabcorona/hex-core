"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Theme names this component accepts — Mermaid's v11/v12 built-ins. */
type DiagramTheme = "default" | "dark" | "forest" | "neutral";

/**
 * Mermaid 13 gave the names `default` and `dark` to new themes and moved
 * the v12 palettes to `classic` and `classic-dark`. Map onto those so a
 * diagram keeps the colours it had on v12.
 */
const MERMAID_13_THEME: Record<DiagramTheme, "classic" | "classic-dark" | "forest" | "neutral"> = {
	default: "classic",
	dark: "classic-dark",
	forest: "forest",
	neutral: "neutral",
};

/**
 * Whether the loaded Mermaid is v13 or later. v13 exports no version
 * string, so test for `renderSync`, which v13 added.
 * @param mermaid - The module's default export
 * @returns True for Mermaid 13+
 */
function isMermaid13(mermaid: object): boolean {
	return "renderSync" in mermaid;
}

/**
 * The `initialize()` settings this component sets. Typed here, not from
 * `mermaid`'s own types, because those differ by major: v12's theme union
 * has no `classic`, v13's config has no `look`. Each branch below only
 * runs on the major that accepts it.
 */
interface DiagramMermaidConfig {
	startOnLoad: false;
	theme: string;
	securityLevel: "strict";
	layout?: "dagre";
	look?: "classic";
	fontFamily?: string;
	flowchart: { wrappingWidth: number; minNodeWidth: number; curve?: "basis" };
}

/**
 * Build the `initialize()` config for the installed Mermaid major.
 * @param theme - The component's theme prop
 * @param v13 - Whether Mermaid 13+ is loaded
 * @returns Config that renders the same diagram on v11, v12 and v13
 */
function mermaidConfig(theme: DiagramTheme, v13: boolean): DiagramMermaidConfig {
	if (v13) {
		// v13 removed `look` (themes carry geometry now) and changed two more
		// defaults: the Arimo font and stepped edges. Restore v12's font
		// stack and S-curves.
		return {
			startOnLoad: false,
			theme: MERMAID_13_THEME[theme],
			securityLevel: "strict",
			fontFamily: '"trebuchet ms", verdana, arial, sans-serif',
			flowchart: { wrappingWidth: 200, minNodeWidth: 0, curve: "basis" },
		};
	}
	// Mermaid 12 changed these defaults (ELK layout, "neo" look, narrower
	// label wrapping, a minimum node width). Pin the v11 values so a
	// diagram renders the same on every major.
	return {
		startOnLoad: false,
		theme,
		securityLevel: "strict",
		layout: "dagre",
		look: "classic",
		flowchart: { wrappingWidth: 200, minNodeWidth: 0 },
	};
}

/**
 * Render a Mermaid diagram from a source string. Useful for AI agent
 * outputs that emit flowcharts / sequence diagrams / class diagrams in
 * Markdown — pipe the code-fence body straight in.
 *
 * Heavy peer: requires `mermaid` (~700 KB gzip). The hex-core CLI's `add`
 * flow prompts before installing — this is the largest engine in the
 * AI Elements set, so the consumer should opt in deliberately.
 *
 * @example
 * <Diagram>{`flowchart LR\n  A --> B\n  B --> C`}</Diagram>
 *
 * <Diagram theme="dark" id="agent-flow">{mermaidSource}</Diagram>
 */
export interface DiagramProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "onError"> {
	/** Mermaid source string. */
	children: string;
	/** Light or dark mermaid theme. Default "default" (light). */
	theme?: DiagramTheme;
	/** Stable ID for the rendered SVG. Required when multiple diagrams share a page; auto-generated when omitted. */
	id?: string;
	/** Called on parse/render failure with the engine's message. */
	onError?: (message: string) => void;
	/**
	 * Accessible name for the diagram. Used when the source has no
	 * `accTitle`; without either, the name falls back to the diagram type
	 * ("flowchart diagram").
	 */
	label?: string;
}

/**
 * Give the rendered SVG an accessible name when Mermaid left it without
 * one. Mermaid 13 marks every diagram `role="img"` but names it only
 * from an `accTitle` in the source, which agent output rarely has.
 * @param svg - The rendered root `<svg>`
 * @param label - The consumer's name for the diagram, if any
 */
function nameSvg(svg: SVGSVGElement, label: string | undefined): void {
	// Mermaid names a diagram only through `aria-labelledby` (from
	// `accTitle`), so any `aria-label` here is ours and is refreshed.
	if (svg.hasAttribute("aria-labelledby")) return;
	const kind = svg.getAttribute("aria-roledescription");
	svg.setAttribute("aria-label", label ?? (kind ? `${kind} diagram` : "Diagram"));
}

/**
 * Renders a Mermaid diagram from source.
 * @param props - Source string + theme + lifecycle callbacks
 * @returns A div containing the rendered SVG
 */
function Diagram({ children: source, theme = "default", id, onError, label, className, ...rest }: DiagramProps) {
	const [svg, setSvg] = React.useState<string>("");
	const containerRef = React.useRef<HTMLDivElement>(null);
	const [error, setError] = React.useState<string | null>(null);
	const onErrorRef = React.useRef(onError);
	onErrorRef.current = onError;

	// useId is stable across SSR/hydration AND unique per component instance,
	// avoiding the module-singleton counter bug where two diagrams in
	// streamed AI output collide on mermaid's internal cache key. Mermaid
	// rejects ":" in IDs (React's useId emits ":r0:"-style) so strip it.
	const reactId = React.useId();
	const stableId = id ?? `hex-diagram-${reactId.replace(/:/g, "-")}`;

	React.useEffect(() => {
		let cancelled = false;
		setError(null);
		void (async () => {
			try {
				const { default: mermaid } = await import("mermaid");
				if (cancelled) return;
				// Typed as a plain object: see DiagramMermaidConfig.
				const initialize: (config: object) => void = mermaid.initialize;
				initialize(mermaidConfig(theme, isMermaid13(mermaid)));
				const { svg: rendered } = await mermaid.render(stableId, source);
				if (!cancelled) setSvg(rendered);
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				if (cancelled) return;
				setError(message);
				onErrorRef.current?.(message);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [source, theme, stableId]);

	React.useEffect(() => {
		const root = containerRef.current?.querySelector("svg");
		if (root) nameSvg(root, label);
		// After an error the same svg goes into a new element.
	}, [svg, label, error]);

	if (error) {
		return (
			<div
				{...rest}
				data-hex-diagram-error
				role="alert"
				className={cn(
					"rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive",
					className,
				)}
			>
				<div className="font-medium">Diagram failed to render</div>
				<pre className="mt-1 whitespace-pre-wrap text-xs opacity-80">{error}</pre>
			</div>
		);
	}

	return (
		<div
			{...rest}
			ref={containerRef}
			data-hex-diagram
			data-theme={theme}
			className={cn("overflow-auto rounded-md border bg-background p-3", className)}
			// dangerouslySetInnerHTML: mermaid sanitizes its own SVG output via
			// securityLevel="strict" (no foreignObject, no script tags). Source
			// strings still come from the consumer — never from untrusted user
			// input without their own validation upstream.
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}

export { Diagram };
