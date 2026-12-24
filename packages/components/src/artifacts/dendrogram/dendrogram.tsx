"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * Clustering tree where every leaf sits at the same depth, regardless of
 * branch length — the visual signature of taxonomies, phylogenetic trees,
 * and hierarchical-clustering output. Backed by d3-hierarchy's `cluster`
 * layout (distinct from `tree`, which packs leaves variably).
 *
 * Heavy peer: requires `d3-hierarchy` (~3 KB gzip).
 *
 * @example
 * <Dendrogram
 *   root={{
 *     id: "root", label: "Animals",
 *     children: [
 *       { id: "mammals", label: "Mammals", children: [
 *         { id: "cat", label: "Cat" },
 *         { id: "dog", label: "Dog" },
 *       ]},
 *       { id: "birds", label: "Birds", children: [{ id: "robin", label: "Robin" }] },
 *     ],
 *   }}
 * />
 */
export type DendrogramNode = {
	id: string;
	label: string;
	children?: DendrogramNode[];
};

export interface DendrogramProps extends Omit<React.SVGAttributes<SVGSVGElement>, "children"> {
	/** Root of the hierarchy. */
	root: DendrogramNode;
	/** "horizontal" runs root-to-leaves left→right; "vertical" runs top→bottom. Default "horizontal". */
	orientation?: "horizontal" | "vertical";
	/** "step" draws right-angle elbow links (taxonomy aesthetic); "diagonal" uses smooth Bezier. Default "step". */
	linkShape?: "step" | "diagonal";
	/** Pixel width of the rendered SVG. Default 600. */
	width?: number;
	/** Pixel height of the rendered SVG. Default 400. */
	height?: number;
	/** Fired when a leaf is clicked. */
	onLeafClick?: (node: DendrogramNode) => void;
}

interface LaidOutNode {
	node: DendrogramNode;
	x: number;
	y: number;
	depth: number;
	isLeaf: boolean;
	/** The label, shortened to the room it has. */
	label: string;
}

interface LaidOutLink {
	source: { x: number; y: number };
	target: { x: number; y: number };
	id: string;
}

type D3HierarchyMod = typeof import("d3-hierarchy");

function Dendrogram({
	root,
	orientation = "horizontal",
	linkShape = "step",
	width = 600,
	height = 400,
	onLeafClick,
	className,
	...rest
}: DendrogramProps) {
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
				data-hex-dendrogram-error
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
				data-hex-dendrogram-loading
				aria-busy="true"
				className={cn("inline-block bg-muted/20", className)}
				style={{ width, height, maxWidth: "100%" }}
			/>
		);
	}

	const { nodes, links } = layout(d3h, root, orientation, width, height);
	const leafCount = nodes.filter((n) => n.isLeaf).length;
	const desc = `Dendrogram with ${leafCount} leaves, rooted at "${root.label}"`;

	return (
		<svg
			{...rest}
			data-hex-dendrogram
			data-orientation={orientation}
			data-link-shape={linkShape}
			// role="img" would hide the buttons inside it.
			role={onLeafClick ? "group" : "img"}
			width={width}
			height={height}
			viewBox={`0 0 ${width} ${height}`}
			className={cn("block", className)}
		>
			<title>Dendrogram</title>
			<desc>{desc}</desc>
			<g data-hex-dendrogram-links>
				{links.map((l) => (
					<path
						key={l.id}
						d={linkPath(l, orientation, linkShape)}
						fill="none"
						stroke="hsl(var(--muted-foreground))"
						strokeOpacity={0.8}
						strokeWidth={1}
					/>
				))}
			</g>
			<g data-hex-dendrogram-nodes>
				{nodes.map((n) => {
					const interactive = n.isLeaf && Boolean(onLeafClick);
					const handleActivate = () => onLeafClick?.(n.node);
					return (
					<g
						key={n.node.id}
						data-hex-dendrogram-node
						data-leaf={n.isLeaf ? "true" : "false"}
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
						{n.isLeaf && n.label !== n.node.label ? <title>{n.node.label}</title> : null}
						<circle
							r={n.isLeaf ? 3 : 2}
							fill={n.isLeaf ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))"}
						/>
						{n.isLeaf ? (
							<text
								x={orientation === "horizontal" ? 6 : 0}
								y={orientation === "horizontal" ? 4 : 14}
								textAnchor={orientation === "horizontal" ? "start" : "middle"}
								fontSize={11}
								fill="hsl(var(--foreground))"
								style={{ paintOrder: "stroke" }}
								stroke="hsl(var(--background))"
								strokeWidth={3}
								strokeLinejoin="round"
							>
								{n.label}
							</text>
						) : null}
					</g>
					);
				})}
			</g>
		</svg>
	);
}

function layout(
	d3h: D3HierarchyMod,
	root: DendrogramNode,
	orientation: "horizontal" | "vertical",
	width: number,
	height: number,
): { nodes: LaidOutNode[]; links: LaidOutLink[] } {
	const hierarchy = d3h.hierarchy<DendrogramNode>(root);
	const clusterFn = d3h.cluster<DendrogramNode>();
	// Horizontal leaves get a right margin that fits the longest label, up to 40%
	// of the width. About 6.2px per character at this font size.
	const longest = hierarchy.leaves().reduce((max, d) => Math.max(max, d.data.label.length), 0);
	const labelMargin = Math.max(104, Math.min(width * 0.4, longest * 6.2 + 12));
	if (orientation === "horizontal") {
		clusterFn.size([height - 32, Math.max(0, width - 16 - labelMargin)]);
	} else {
		clusterFn.size([width - 32, height - 64]);
	}
	// cluster(hierarchy) returns HierarchyPointNode<T> with typed x/y.
	const layoutRoot = clusterFn(hierarchy);

	// Vertical labels sit side by side, so the closest two leaves set the limit.
	const leafX = layoutRoot.leaves().map((d) => d.x).sort((a, b) => a - b);
	const leafGap = leafX.reduce((min, x, i) => Math.min(min, x - (leafX[i - 1] ?? Number.NEGATIVE_INFINITY)), width);
	const labelRoom = orientation === "horizontal" ? labelMargin - 8 : leafGap - 4;
	const maxChars = Math.floor(labelRoom / 6.2);

	const nodes: LaidOutNode[] = [];
	layoutRoot.each((d) => {
		const isLeaf = !d.children || d.children.length === 0;
		const label = truncate(d.data.label, maxChars);
		if (orientation === "horizontal") {
			nodes.push({ node: d.data, x: d.y + 16, y: d.x + 16, depth: d.depth, isLeaf, label });
		} else {
			nodes.push({ node: d.data, x: d.x + 16, y: d.y + 16, depth: d.depth, isLeaf, label });
		}
	});

	const links: LaidOutLink[] = layoutRoot.links().map((link, i) => {
		if (orientation === "horizontal") {
			return {
				source: { x: link.source.y + 16, y: link.source.x + 16 },
				target: { x: link.target.y + 16, y: link.target.x + 16 },
				id: `l-${i}`,
			};
		}
		return {
			source: { x: link.source.x + 16, y: link.source.y + 16 },
			target: { x: link.target.x + 16, y: link.target.y + 16 },
			id: `l-${i}`,
		};
	});

	return { nodes, links };
}

function linkPath(
	link: LaidOutLink,
	orientation: "horizontal" | "vertical",
	linkShape: "step" | "diagonal",
): string {
	const { source: s, target: t } = link;
	if (linkShape === "step") {
		// Turn at the parent, so each child hangs on its own branch.
		if (orientation === "horizontal") {
			return `M${s.x},${s.y} V${t.y} H${t.x}`;
		}
		return `M${s.x},${s.y} H${t.x} V${t.y}`;
	}
	if (orientation === "horizontal") {
		const mx = (s.x + t.x) / 2;
		return `M${s.x},${s.y} C${mx},${s.y} ${mx},${t.y} ${t.x},${t.y}`;
	}
	const my = (s.y + t.y) / 2;
	return `M${s.x},${s.y} C${s.x},${my} ${t.x},${my} ${t.x},${t.y}`;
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

export { Dendrogram };
