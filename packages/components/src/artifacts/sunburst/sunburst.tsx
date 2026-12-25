"use client";

import * as React from "react";
import { pickChartHue } from "../../lib/chart-palette.js";
import { cn } from "../../lib/utils.js";

/**
 * Radial hierarchy by value. Each ring out from the center is a deeper level
 * of the tree; each segment's angular extent is proportional to its summed
 * value. Click any segment to drill into it (the clicked segment becomes the
 * new center); click the center to zoom back out.
 *
 * Heavy peers: requires `d3-hierarchy` and `d3-shape` (~3 KB + ~6 KB gzip).
 *
 * @example
 * <Sunburst
 *   root={{
 *     id: "root", label: "Total",
 *     children: [
 *       { id: "a", label: "A", value: 60, children: [
 *         { id: "a1", label: "A1", value: 40 },
 *         { id: "a2", label: "A2", value: 20 },
 *       ]},
 *       { id: "b", label: "B", value: 30 },
 *     ],
 *   }}
 * />
 */
export type SunburstNode = {
	id: string;
	label: string;
	value?: number;
	children?: SunburstNode[];
};

export interface SunburstProps extends Omit<React.SVGAttributes<SVGSVGElement>, "children"> {
	/** Root of the hierarchy. Leaves require a positive `value`; internal nodes are summed. */
	root: SunburstNode;
	/** Allow a click on a segment to zoom into it as the new center. Default true. */
	drillable?: boolean;
	/** Optional content rendered at the SVG center (e.g. total). */
	centerLabel?: React.ReactNode;
	/** Pixel size of the rendered SVG (it's square). Default 400. */
	size?: number;
	/** Fired when a segment is clicked. Fires before any internal drill. */
	onSegmentClick?: (node: SunburstNode) => void;
}

interface LaidOutSegment {
	node: SunburstNode;
	depth: number;
	x0: number;
	x1: number;
	y0: number;
	y1: number;
	/** Index of this segment's depth-1 ancestor among its siblings.
	 * Used to pick a hue from CHART_PALETTE so all descendants of the
	 * same top-level branch share a color family. */
	rootSiblingIdx: number;
	/** Sum of the leaves below, or the leaf's own value. */
	value: number;
}

type D3HierarchyMod = typeof import("d3-hierarchy");
type D3ShapeMod = typeof import("d3-shape");

/**
 * Sunburst opacity ramp: deeper rings render at lower opacity so they
 * read as subdivisions of their parent without obscuring the parent hue.
 * Hand-tuned: outermost ring lands ~0.45, innermost stays at 0.85.
 *
 * @param depth - Ring depth (1-indexed; 1 is the inner ring).
 * @param maxDepth - The maximum ring depth in the current focused tree.
 * @returns Opacity in [0.45, 0.85].
 */
function depthOpacity(depth: number, maxDepth: number): number {
	if (maxDepth <= 1) return 0.85;
	const t = (depth - 1) / Math.max(1, maxDepth - 1);
	return 0.85 - t * 0.4;
}

function Sunburst({
	root,
	drillable = true,
	centerLabel,
	size = 400,
	onSegmentClick,
	className,
	...rest
}: SunburstProps) {
	const [d3h, setD3h] = React.useState<D3HierarchyMod | null>(null);
	const [d3s, setD3s] = React.useState<D3ShapeMod | null>(null);
	const [loadFailed, setLoadFailed] = React.useState(false);
	const [focusId, setFocusId] = React.useState<string>(root.id);
	const centerRef = React.useRef<SVGGElement>(null);
	const nextFocusRef = React.useRef<string | null>(null);

	React.useEffect(() => {
		let cancelled = false;
		void Promise.all([import("d3-hierarchy"), import("d3-shape")]).then(
			([h, s]) => {
				if (cancelled) return;
				setD3h(h);
				setD3s(s);
			},
			() => {
				if (!cancelled) setLoadFailed(true);
			},
		);
		return () => {
			cancelled = true;
		};
	}, []);

	// Zoom back out for a different tree. Compared by id: an inline `root` is a
	// new object on every parent render.
	const treeKey = JSON.stringify(collectIds(root));
	const [activeKey, setActiveKey] = React.useState(treeKey);
	if (activeKey !== treeKey) {
		setActiveKey(treeKey);
		setFocusId(root.id);
	}

	// Drilling swaps the element that was activated for another one. Move focus
	// along, or keyboard users start again from the top of the page.
	React.useEffect(() => {
		const id = nextFocusRef.current;
		nextFocusRef.current = null;
		if (id === null) return;
		const parts = centerRef.current?.ownerSVGElement?.querySelectorAll<SVGElement>("[data-node-id]") ?? [];
		for (const part of parts) if (part.getAttribute("data-node-id") === id) part.focus();
	}, [focusId]);

	if (loadFailed) {
		return (
			<div
				data-hex-sunburst-error
				role="alert"
				className={cn(
					"inline-flex items-center justify-center rounded-md border border-destructive/40 bg-destructive/5 p-3 text-center text-sm text-destructive",
					className,
				)}
				style={{ width: size, height: size, maxWidth: "100%" }}
			>
				This chart could not load. It needs d3-hierarchy and d3-shape.
			</div>
		);
	}

	if (!d3h || !d3s) {
		return (
			<div
				data-hex-sunburst-loading
				aria-busy="true"
				className={cn("inline-block bg-muted/20", className)}
				style={{ width: size, height: size, maxWidth: "100%" }}
			/>
		);
	}

	const focused = findNode(root, focusId) ?? root;
	const radius = size / 2;
	const segments = layout(d3h, focused, radius);
	const maxDepth = segments.reduce((m, s) => Math.max(m, s.depth), 1);
	const arc = d3s
		.arc<LaidOutSegment>()
		.startAngle((s) => s.x0)
		.endAngle((s) => s.x1)
		.innerRadius((s) => s.y0)
		.outerRadius((s) => s.y1)
		.padAngle(0.005)
		.padRadius(radius);

	const handleSegmentClick = (segment: LaidOutSegment) => {
		onSegmentClick?.(segment.node);
		if (!drillable) return;
		const hasChildren = segment.node.children && segment.node.children.length > 0;
		if (!hasChildren) return;
		nextFocusRef.current = segment.node.id;
		setFocusId(segment.node.id);
	};

	const canGoBack = drillable && focused.id !== root.id;
	const handleCenterClick = () => {
		nextFocusRef.current = focused.id;
		setFocusId(root.id);
	};

	const isActive = (s: LaidOutSegment) =>
		Boolean(onSegmentClick) || (drillable && Boolean(s.node.children?.length));
	// The first segment is the focused node itself, drawn as the center.
	const centerRadius = Math.min(radius / 4, segments[0]?.y1 ?? radius);

	const desc = `Sunburst with ${segments.length} segments, focused on "${focused.label}"`;

	return (
		<svg
			{...rest}
			data-hex-sunburst
			data-focus-id={focusId}
			// role="img" would hide the buttons inside it.
			role={canGoBack || segments.some((s) => s.depth > 0 && isActive(s)) ? "group" : "img"}
			width={size}
			height={size}
			viewBox={`${-radius} ${-radius} ${size} ${size}`}
			className={cn("block", className)}
		>
			<title>Sunburst</title>
			<desc>{desc}</desc>
			<g data-hex-sunburst-segments>
				{segments
					.filter((s) => s.depth > 0)
					.map((s) => {
						const interactive = isActive(s);
						const handleActivate = () => handleSegmentClick(s);
						return (
						<path
							key={s.node.id}
							data-hex-sunburst-segment
							data-node-id={s.node.id}
							data-depth={s.depth}
							d={arc(s) ?? ""}
							fill={pickChartHue(s.rootSiblingIdx)}
							fillOpacity={depthOpacity(s.depth, maxDepth)}
							stroke="hsl(var(--background))"
							strokeWidth={1}
							className={interactive ? "focus-visible:outline-2 focus-visible:outline-ring" : undefined}
							role={interactive ? "button" : undefined}
							tabIndex={interactive ? 0 : undefined}
							aria-label={interactive ? `${s.node.label}: ${s.value.toLocaleString("en-US")}` : undefined}
							style={interactive ? { cursor: "pointer" } : undefined}
							onClick={interactive ? handleActivate : undefined}
							onKeyDown={interactive ? (e) => activateOnKey(e, handleActivate) : undefined}
						/>
						);
					})}
			</g>
			<g data-hex-sunburst-labels aria-hidden="true" pointerEvents="none">
				{segments
					.filter((s) => s.depth > 0 && s.x1 - s.x0 > 0.18)
					.map((s) => {
						const angle = (s.x0 + s.x1) / 2;
						const rMid = (s.y0 + s.y1) / 2;
						const cx = Math.sin(angle) * rMid;
						const cy = -Math.cos(angle) * rMid;
						return (
							<text
								key={`${s.node.id}-label`}
								x={cx}
								y={cy}
								textAnchor="middle"
								dy="0.35em"
								fontSize={11}
								fontWeight={500}
								fill="hsl(var(--background))"
								style={{ paintOrder: "stroke", stroke: "hsl(var(--foreground) / 0.25)", strokeWidth: 2 }}
							>
								{s.node.label}
							</text>
						);
					})}
			</g>
			<g
				data-hex-sunburst-center
				ref={centerRef}
				data-node-id={focused.id}
				className={canGoBack ? "focus-visible:outline-2 focus-visible:outline-ring" : undefined}
				role={canGoBack ? "button" : undefined}
				tabIndex={canGoBack ? 0 : undefined}
				aria-label={canGoBack ? `Back to ${root.label}` : undefined}
				style={canGoBack ? { cursor: "pointer" } : undefined}
				onClick={canGoBack ? handleCenterClick : undefined}
				onKeyDown={canGoBack ? (e) => activateOnKey(e, handleCenterClick) : undefined}
			>
				<circle r={centerRadius} fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth={1} />
				{centerLabel ? (
					<foreignObject x={-centerRadius} y={-centerRadius} width={centerRadius * 2} height={centerRadius * 2}>
						<div
							style={{
								width: "100%",
								height: "100%",
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								textAlign: "center",
								fontSize: 12,
								padding: 4,
							}}
						>
							{centerLabel}
						</div>
					</foreignObject>
				) : (
					<text
						textAnchor="middle"
						dy="0.35em"
						fontSize={12}
						fontWeight={600}
						fill="hsl(var(--foreground))"
					>
						{focused.label}
					</text>
				)}
			</g>
		</svg>
	);
}

function layout(d3h: D3HierarchyMod, focused: SunburstNode, radius: number): LaidOutSegment[] {
	const hierarchy = d3h
		.hierarchy<SunburstNode>(focused)
		.sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
		.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
	// partition(hierarchy) returns HierarchyRectangularNode<T> with typed
	// x0/x1/y0/y1 (angle range × radius range for sunburst).
	const layoutRoot = d3h.partition<SunburstNode>().size([2 * Math.PI, radius])(hierarchy);
	const segments: LaidOutSegment[] = [];
	layoutRoot.each((d) => {
		// Walk up to the depth-1 ancestor so all descendants of "Equity"
		// share the Equity hue, distinct from "Fixed Income".
		let cursor: typeof d | null = d;
		while (cursor && cursor.depth > 1) cursor = cursor.parent;
		const ancestorIdx = cursor?.parent?.children?.indexOf(cursor) ?? 0;
		segments.push({
			node: d.data,
			depth: d.depth,
			x0: d.x0,
			x1: d.x1,
			y0: d.y0,
			y1: d.y1,
			rootSiblingIdx: Math.max(0, ancestorIdx),
			value: d.value ?? 0,
		});
	});
	return segments;
}

function collectIds(node: SunburstNode): string[] {
	return [node.id, ...(node.children ?? []).flatMap(collectIds)];
}

function findNode(root: SunburstNode, id: string): SunburstNode | null {
	if (root.id === id) return root;
	if (!root.children) return null;
	for (const c of root.children) {
		const f = findNode(c, id);
		if (f) return f;
	}
	return null;
}

function activateOnKey(e: React.KeyboardEvent, fn: () => void): void {
	if (e.key === "Enter" || e.key === " ") {
		e.preventDefault();
		fn();
	}
}

export { Sunburst };
