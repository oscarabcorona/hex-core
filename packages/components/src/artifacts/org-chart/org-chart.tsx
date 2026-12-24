"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/**
 * Top-down organizational chart. Pass a hierarchy of people / teams / units
 * and the component lays them out vertically using d3-hierarchy's tree
 * layout. Nodes can be collapsed by clicking; collapsed branches contribute
 * a "+N" badge but no further layout.
 *
 * Heavy peer: requires `d3-hierarchy` (~3 KB gzip).
 *
 * @example
 * <OrgChart
 *   root={{
 *     id: "ceo",
 *     label: "Jane Doe",
 *     subtitle: "CEO",
 *     children: [
 *       { id: "cto", label: "Bob Smith", subtitle: "CTO" },
 *     ],
 *   }}
 * />
 */
export type OrgNode = {
	id: string;
	label: string;
	subtitle?: string;
	/** Small round picture at the left of the card. */
	avatarUrl?: string;
	children?: OrgNode[];
};

export interface OrgChartProps extends Omit<React.SVGAttributes<SVGSVGElement>, "children"> {
	/** Root of the org hierarchy. */
	root: OrgNode;
	/** Allow nodes to be clicked to collapse their subtree. Default true. */
	collapsible?: boolean;
	/** All nodes deeper than this depth render collapsed by default. Default Infinity (all expanded). */
	defaultExpandedDepth?: number;
	/** Largest pixel width of each node card; crowded rows shrink it. Default 180. */
	nodeWidth?: number;
	/** Pixel height of each node card. Default 64. */
	nodeHeight?: number;
	/** Pixel width of the rendered SVG. Default 800. */
	width?: number;
	/** Pixel height of the rendered SVG. Default 480. */
	height?: number;
	/** Fired when a node is clicked. Fires before any internal collapse toggle. */
	onNodeClick?: (node: OrgNode) => void;
}

interface LaidOut {
	node: OrgNode;
	x: number;
	y: number;
	depth: number;
	collapsedCount: number;
}

interface LaidOutLink {
	source: { x: number; y: number };
	target: { x: number; y: number };
	id: string;
}

type D3HierarchyMod = typeof import("d3-hierarchy");

function OrgChart({
	root,
	collapsible = true,
	defaultExpandedDepth = Number.POSITIVE_INFINITY,
	nodeWidth: maxNodeWidth = 180,
	nodeHeight = 64,
	width = 800,
	height = 480,
	onNodeClick,
	className,
	...rest
}: OrgChartProps) {
	const [d3h, setD3h] = React.useState<D3HierarchyMod | null>(null);
	const [loadFailed, setLoadFailed] = React.useState(false);
	const [collapsed, setCollapsed] = React.useState<Set<string>>(() => seedCollapsed(root, defaultExpandedDepth));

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

	// A different tree starts from its default state, so stale ids do not collapse
	// branches in the new data. Compared by id: an inline `root` is a new object
	// on every parent render.
	const treeKey = JSON.stringify([String(defaultExpandedDepth), collectIds(root)]);
	const [activeKey, setActiveKey] = React.useState(treeKey);
	if (activeKey !== treeKey) {
		setActiveKey(treeKey);
		setCollapsed(seedCollapsed(root, defaultExpandedDepth));
	}
	const avatarClipId = `hex-org-chart-avatar-${React.useId().replace(/:/g, "-")}`;

	if (loadFailed) {
		return (
			<div
				data-hex-org-chart-error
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
				data-hex-org-chart-loading
				aria-busy="true"
				className={cn("inline-block bg-muted/20", className)}
				style={{ width, height, maxWidth: "100%" }}
			/>
		);
	}

	const { nodes, links, nodeWidth } = layout(d3h, root, collapsed, width, height, maxNodeWidth, nodeHeight);
	const avatarSize = Math.min(32, nodeHeight - 16);
	const isInteractive = Boolean(onNodeClick) || (collapsible && Boolean(root.children?.length));
	const desc = `Organizational chart with ${nodes.length} visible node${nodes.length === 1 ? "" : "s"}, rooted at "${root.label}"`;

	const handleClick = (node: OrgNode) => {
		onNodeClick?.(node);
		if (!collapsible) return;
		const hasChildren = node.children && node.children.length > 0;
		if (!hasChildren) return;
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (next.has(node.id)) next.delete(node.id);
			else next.add(node.id);
			return next;
		});
	};

	return (
		<svg
			{...rest}
			data-hex-org-chart
			// role="img" would hide the buttons inside it.
			role={isInteractive ? "group" : "img"}
			width={width}
			height={height}
			viewBox={`0 0 ${width} ${height}`}
			className={cn("block", className)}
		>
			<title>Org chart</title>
			<desc>{desc}</desc>
			{nodes.some((n) => n.node.avatarUrl) ? (
				<clipPath id={avatarClipId}>
					<circle cx={12 + avatarSize / 2} cy={nodeHeight / 2} r={avatarSize / 2} />
				</clipPath>
			) : null}
			<g data-hex-org-chart-links>
				{links.map((l) => (
					<path
						key={l.id}
						d={`M${l.source.x},${l.source.y} C${l.source.x},${(l.source.y + l.target.y) / 2} ${l.target.x},${(l.source.y + l.target.y) / 2} ${l.target.x},${l.target.y}`}
						fill="none"
						stroke="hsl(var(--muted-foreground))"
						strokeOpacity={0.5}
						strokeWidth={1}
					/>
				))}
			</g>
			<g data-hex-org-chart-nodes>
				{nodes.map((n) => {
					const hasChildren = Boolean(n.node.children?.length);
					const interactive = Boolean(onNodeClick) || (collapsible && hasChildren);
					const textX = n.node.avatarUrl ? 20 + avatarSize : 12;
					const label = truncate(n.node.label, Math.floor((nodeWidth - textX - 12) / 7));
					const subtitle = truncate(n.node.subtitle ?? "", Math.floor((nodeWidth - textX - 12) / 6));
					const fullText = [n.node.label, n.node.subtitle].filter(Boolean).join(", ");
					const isShortened = label !== n.node.label || subtitle !== (n.node.subtitle ?? "");
					return (
					<g
						key={n.node.id}
						data-hex-org-chart-node
						data-depth={n.depth}
						transform={`translate(${n.x - nodeWidth / 2},${n.y - nodeHeight / 2})`}
						className={interactive ? "focus-visible:outline-2 focus-visible:outline-ring" : undefined}
						role={interactive ? "button" : undefined}
						tabIndex={interactive ? 0 : undefined}
						aria-label={interactive ? fullText : undefined}
						style={interactive ? { cursor: "pointer" } : undefined}
						onClick={interactive ? () => handleClick(n.node) : undefined}
						onKeyDown={interactive ? (e) => activateOnKey(e, () => handleClick(n.node)) : undefined}
						aria-expanded={collapsible && hasChildren ? !collapsed.has(n.node.id) : undefined}
					>
						{isShortened ? <title>{fullText}</title> : null}
						<rect
							width={nodeWidth}
							height={nodeHeight}
							rx={8}
							ry={8}
							fill="hsl(var(--card))"
							stroke="hsl(var(--border))"
							strokeWidth={1}
						/>
						{n.node.avatarUrl ? (
							<image
								href={n.node.avatarUrl}
								x={12}
								y={(nodeHeight - avatarSize) / 2}
								width={avatarSize}
								height={avatarSize}
								preserveAspectRatio="xMidYMid slice"
								clipPath={`url(#${avatarClipId})`}
							/>
						) : null}
						<text
							x={textX}
							y={24}
							fontSize={13}
							fontWeight={600}
							fill="hsl(var(--foreground))"
						>
							{label}
						</text>
						{n.node.subtitle ? (
							<text
								x={textX}
								y={42}
								fontSize={11}
								fill="hsl(var(--muted-foreground))"
							>
								{subtitle}
							</text>
						) : null}
						{n.collapsedCount > 0 ? (
							<g transform={`translate(${nodeWidth - 28},${nodeHeight - 18})`}>
								<rect
									width={20}
									height={14}
									rx={7}
									ry={7}
									fill="hsl(var(--primary))"
									opacity={0.85}
								/>
								<text
									x={10}
									y={10}
									fontSize={9}
									fontWeight={600}
									fill="hsl(var(--primary-foreground))"
									textAnchor="middle"
								>
									{`+${n.collapsedCount}`}
								</text>
							</g>
						) : null}
					</g>
					);
				})}
			</g>
		</svg>
	);
}

function seedCollapsed(root: OrgNode, maxDepth: number): Set<string> {
	if (!Number.isFinite(maxDepth)) return new Set();
	const collapsed = new Set<string>();
	const walk = (n: OrgNode, depth: number) => {
		if (depth >= maxDepth && n.children && n.children.length > 0) {
			collapsed.add(n.id);
			return;
		}
		n.children?.forEach((c) => walk(c, depth + 1));
	};
	walk(root, 0);
	return collapsed;
}

function layout(
	d3h: D3HierarchyMod,
	root: OrgNode,
	collapsed: Set<string>,
	width: number,
	height: number,
	maxNodeWidth: number,
	nodeHeight: number,
): { nodes: LaidOut[]; links: LaidOutLink[]; nodeWidth: number } {
	// Pre-build an id → original-node map so collapsed-count lookup is O(1) per
	// node (vs O(N) DFS), keeping the whole layout pass O(N) for trees up to a
	// few thousand nodes.
	const indexById = new Map<string, OrgNode>();
	indexNodes(root, indexById);

	const visible = pruneCollapsed(root, collapsed);
	const hierarchy = d3h.hierarchy<OrgNode>(visible);
	const layoutRoot = d3h.tree<OrgNode>().size([width - 32, height - nodeHeight])(hierarchy);
	const nodes: LaidOut[] = [];
	layoutRoot.each((d) => {
		// d.data is a copy without its collapsed children. Clicks need the full node.
		const node = indexById.get(d.data.id) ?? d.data;
		const collapsedCount = collapsed.has(node.id) ? countDescendants(node) : 0;
		nodes.push({ node, x: d.x + 16, y: d.y + nodeHeight / 2, depth: d.depth, collapsedCount });
	});
	// Cards on one level must not overlap, so the closest two set the width.
	const lastX = new Map<number, number>();
	let nodeWidth = Math.min(maxNodeWidth, width - 8);
	for (const n of nodes) {
		const previous = lastX.get(n.depth);
		if (previous !== undefined) nodeWidth = Math.min(nodeWidth, n.x - previous - 8);
		lastX.set(n.depth, n.x);
	}
	nodeWidth = Math.max(24, nodeWidth);
	const links: LaidOutLink[] = layoutRoot.links().map((link, i) => ({
		source: { x: link.source.x + 16, y: link.source.y + nodeHeight / 2 },
		target: { x: link.target.x + 16, y: link.target.y + nodeHeight / 2 },
		id: `l-${i}`,
	}));
	return { nodes, links, nodeWidth };
}

function pruneCollapsed(node: OrgNode, collapsed: Set<string>): OrgNode {
	if (collapsed.has(node.id)) {
		return { ...node, children: undefined };
	}
	if (!node.children || node.children.length === 0) return node;
	return { ...node, children: node.children.map((c) => pruneCollapsed(c, collapsed)) };
}

function indexNodes(node: OrgNode, out: Map<string, OrgNode>): void {
	out.set(node.id, node);
	if (!node.children) return;
	for (const c of node.children) indexNodes(c, out);
}

function collectIds(node: OrgNode): string[] {
	return [node.id, ...(node.children ?? []).flatMap(collectIds)];
}

function countDescendants(node: OrgNode): number {
	if (!node.children || node.children.length === 0) return 0;
	return node.children.reduce((sum, c) => sum + 1 + countDescendants(c), 0);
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

export { OrgChart };
