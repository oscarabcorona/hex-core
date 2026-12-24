"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * Typed React MindMap. Pass a hierarchical `root` node and the component lays
 * the children out radially (or horizontally) using d3-hierarchy's tree
 * layout. No Mermaid string parsing — the data shape IS the API, so consumers
 * can build mind maps from typed application state instead of templating a
 * DSL.
 *
 * Heavy peer: requires `d3-hierarchy` (~3 KB gzip). The hex-core CLI's `add`
 * flow prompts before installing.
 *
 * @example
 * <MindMap
 *   root={{
 *     id: "root",
 *     label: "Project",
 *     children: [
 *       { id: "ui", label: "UI", children: [{ id: "btn", label: "Button" }] },
 *       { id: "api", label: "API" },
 *     ],
 *   }}
 * />
 */
export type MindMapNode = {
	id: string;
	label: string;
	children?: MindMapNode[];
	data?: unknown;
};

export interface MindMapProps extends Omit<React.SVGAttributes<SVGSVGElement>, "children"> {
	/** Root of the hierarchy. */
	root: MindMapNode;
	/** "radial" lays children around the root; "horizontal" runs left→right. Default "radial". */
	orientation?: "radial" | "horizontal";
	/** Pixel width of the rendered SVG. Default 600. */
	width?: number;
	/** Pixel height of the rendered SVG. Default 400. */
	height?: number;
	/** Fired when a node is clicked. */
	onNodeClick?: (node: MindMapNode) => void;
}

interface LaidOutNode {
	node: MindMapNode;
	x: number;
	y: number;
	depth: number;
	/** The label, shortened to the room it has. */
	label: string;
	/** Which side of the dot the label is on. */
	side: "left" | "right";
}

interface LaidOutLink {
	source: { x: number; y: number };
	target: { x: number; y: number };
	id: string;
}

type D3HierarchyMod = typeof import("d3-hierarchy");

function MindMap({
	root,
	orientation = "radial",
	width = 600,
	height = 400,
	onNodeClick,
	className,
	...rest
}: MindMapProps) {
	const [d3h, setD3h] = React.useState<D3HierarchyMod | null>(null);
	const [loadFailed, setLoadFailed] = React.useState(false);

	React.useEffect(() => {
		let cancelled = false;
		void import("d3-hierarchy").then(
			(mod) => {
				if (!cancelled) setD3h(mod);
			},
			() => {
				if (!cancelled) setLoadFailed(true);
			},
		);
		return () => {
			cancelled = true;
		};
	}, []);

	if (loadFailed) {
		return (
			<div
				data-hex-mind-map-error
				role="alert"
				className={cn(
					"inline-flex items-center justify-center rounded-md border border-destructive/40 bg-destructive/5 p-3 text-center text-sm text-destructive",
					className,
				)}
				style={{ width, height, maxWidth: "100%" }}
			>
				This chart could not load. It needs d3-hierarchy.
			</div>
		);
	}

	if (!d3h) {
		return (
			<div
				data-hex-mind-map-loading
				aria-busy="true"
				className={cn("inline-block bg-muted/20", className)}
				style={{ width, height, maxWidth: "100%" }}
			/>
		);
	}

	const { nodes, links, viewBox } = layout(d3h, root, orientation, width, height);
	const nodeCount = nodes.length;
	const desc = `Mind map with ${nodeCount} node${nodeCount === 1 ? "" : "s"}, rooted at "${root.label}"`;

	return (
		<svg
			{...rest}
			data-hex-mind-map
			data-orientation={orientation}
			// role="img" would hide the buttons inside it.
			role={onNodeClick ? "group" : "img"}
			viewBox={viewBox}
			width={width}
			height={height}
			className={cn("block", className)}
		>
			<title>Mind map</title>
			<desc>{desc}</desc>
			<g data-hex-mind-map-links>
				{links.map((l) => (
					<path
						key={l.id}
						d={linkPath(l, orientation)}
						fill="none"
						stroke="hsl(var(--muted-foreground))"
						strokeOpacity={0.7}
						strokeWidth={1.5}
					/>
				))}
			</g>
			<g data-hex-mind-map-nodes>
				{nodes.map((n) => {
					const interactive = Boolean(onNodeClick);
					const handleActivate = () => onNodeClick?.(n.node);
					return (
					<g
						key={n.node.id}
						data-hex-mind-map-node
						data-depth={n.depth}
						transform={`translate(${n.x},${n.y})`}
						className={interactive ? "focus-visible:outline-2 focus-visible:outline-ring" : undefined}
						role={interactive ? "button" : undefined}
						tabIndex={interactive ? 0 : undefined}
						aria-label={interactive ? n.node.label : undefined}
						style={interactive ? { cursor: "pointer" } : undefined}
						onClick={interactive ? handleActivate : undefined}
						onKeyDown={interactive ? (e) => activateOnKey(e, handleActivate) : undefined}
					>
						{n.label !== n.node.label ? <title>{n.node.label}</title> : null}
						<circle
							r={4}
							fill="hsl(var(--primary))"
							stroke="hsl(var(--background))"
							strokeWidth={2}
						/>
						<text
							x={n.side === "right" ? 8 : -8}
							textAnchor={n.side === "right" ? "start" : "end"}
							y={4}
							fontSize={12}
							fill="hsl(var(--foreground))"
							style={{ paintOrder: "stroke" }}
							stroke="hsl(var(--background))"
							strokeWidth={3}
							strokeLinejoin="round"
						>
							{n.label}
						</text>
					</g>
					);
				})}
			</g>
		</svg>
	);
}

/** Rough width of one label character. */
const CHAR_PX = 6.5;

function layout(
	d3h: D3HierarchyMod,
	root: MindMapNode,
	orientation: "radial" | "horizontal",
	width: number,
	height: number,
): { nodes: LaidOutNode[]; links: LaidOutLink[]; viewBox: string } {
	const hierarchy = d3h.hierarchy<MindMapNode>(root);

	if (orientation === "radial") {
		// Shrink the rings until every label fits beside its dot. A label asks for
		// at most a fifth of the width, and is shortened beyond that.
		const radius = hierarchy.descendants().reduce((max, d) => {
			if (d.depth === 0) return max;
			const labelRoom = Math.min(width * 0.2, d.data.label.length * CHAR_PX + 10);
			return Math.max(0, Math.min(max, ((width / 2 - 16 - labelRoom) * hierarchy.height) / d.depth));
		}, Math.max(0, height / 2 - 16));
		// d3.tree(hierarchy) returns the layout-mutated root typed as
		// HierarchyPointNode<T> — its `x`/`y` are populated by the call.
		const layoutRoot = d3h.tree<MindMapNode>().size([2 * Math.PI, radius])(hierarchy);
		const nodes: LaidOutNode[] = [];
		const links: LaidOutLink[] = [];
		layoutRoot.each((d) => {
			const point = polarToCartesian(d.x, d.y);
			// Labels on the left half point left, away from the center.
			const side = point.x < -1 ? "left" : "right";
			const room = width / 2 - Math.abs(point.x) - 10;
			const label = truncate(d.data.label, Math.floor(room / CHAR_PX));
			nodes.push({ node: d.data, x: point.x, y: point.y, depth: d.depth, label, side });
		});
		layoutRoot.links().forEach((link, i) => {
			const sPt = polarToCartesian(link.source.x, link.source.y);
			const tPt = polarToCartesian(link.target.x, link.target.y);
			links.push({ source: sPt, target: tPt, id: `l-${i}` });
		});
		return {
			nodes,
			links,
			viewBox: `${-width / 2} ${-height / 2} ${width} ${height}`,
		};
	}

	const layoutRoot = d3h.tree<MindMapNode>().size([height - 32, Math.max(0, width - 200)])(hierarchy);
	// Moves the drawing off the edges, so the root dot is not cut in half.
	const inset = 16;
	const columnStep = Math.max(0, width - 200) / Math.max(1, layoutRoot.height);
	const nodes: LaidOutNode[] = [];
	const links: LaidOutLink[] = [];
	layoutRoot.each((d) => {
		// Horizontal: swap d3's (x, y) so depth runs along the SVG x-axis.
		const x = d.y + inset;
		const room = d.children ? columnStep - 16 : width - x - 10;
		const label = truncate(d.data.label, Math.floor(room / CHAR_PX));
		nodes.push({ node: d.data, x, y: d.x + inset, depth: d.depth, label, side: "right" });
	});
	layoutRoot.links().forEach((link, i) => {
		links.push({
			source: { x: link.source.y + inset, y: link.source.x + inset },
			target: { x: link.target.y + inset, y: link.target.x + inset },
			id: `l-${i}`,
		});
	});
	return {
		nodes,
		links,
		viewBox: `0 0 ${width} ${height}`,
	};
}

function polarToCartesian(angle: number, radius: number): { x: number; y: number } {
	return {
		x: radius * Math.cos(angle - Math.PI / 2),
		y: radius * Math.sin(angle - Math.PI / 2),
	};
}

function linkPath(link: LaidOutLink, orientation: "radial" | "horizontal"): string {
	const { source: s, target: t } = link;
	if (orientation === "horizontal") {
		const mx = (s.x + t.x) / 2;
		return `M${s.x},${s.y} C${mx},${s.y} ${mx},${t.y} ${t.x},${t.y}`;
	}
	return `M${s.x},${s.y} C${s.x},${(s.y + t.y) / 2} ${t.x},${(s.y + t.y) / 2} ${t.x},${t.y}`;
}

function truncate(s: string, max: number): string {
	if (s.length <= max) return s;
	return `${s.slice(0, Math.max(1, max - 1))}…`;
}

function activateOnKey(e: React.KeyboardEvent, fn: () => void): void {
	if (e.key === "Enter" || e.key === " ") {
		e.preventDefault();
		fn();
	}
}

export { MindMap };
