"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

// Local ambient: bundlers replace `process.env.NODE_ENV` at build time. Avoids
// pulling @types/node in for one development warning.
declare const process: { env: { NODE_ENV?: string } } | undefined;

/**
 * Image occlusion — image with rectangular regions hidden behind opaque
 * overlays. Click / Enter / Space on a region reveals what's underneath.
 * Coordinates are 0–1 fractions of the rendered image so the layout
 * stays correct at any size. Pure HTML; no heavy peer.
 *
 * Common for anatomy diagrams, geographic maps, code snippets — any
 * visual where labels or sub-regions are the recall target.
 *
 * @example
 * <ImageOcclusion
 *   src="/anatomy/heart.png"
 *   alt="Cross-section of a human heart"
 *   regions={[
 *     { id: "lv", x: 0.42, y: 0.55, width: 0.18, height: 0.22, label: "Left ventricle" },
 *     { id: "ra", x: 0.58, y: 0.20, width: 0.16, height: 0.18, label: "Right atrium" },
 *   ]}
 * />
 */
export type OcclusionRegion = {
	id: string;
	/** All coords are 0–1 fractions of the rendered image. */
	x: number;
	y: number;
	width: number;
	height: number;
	label?: string;
};

export interface ImageOcclusionProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Image source URL. */
	src: string;
	/** Alt text for the underlying image. */
	alt: string;
	/** Rectangular regions to hide on top of the image. */
	regions: OcclusionRegion[];
	/** Fired with the region id when a region is revealed (not when hidden again). */
	onRegionReveal?: (id: string) => void;
}

function ImageOcclusion({
	src,
	alt,
	regions,
	onRegionReveal,
	className,
	...rest
}: ImageOcclusionProps) {
	const [revealed, setRevealed] = React.useState<Set<string>>(() => new Set());

	// Another image starts covered, even when it reuses region ids.
	const imageKey = JSON.stringify([src, regions.map((r) => r.id)]);
	const [activeKey, setActiveKey] = React.useState(imageKey);
	if (activeKey !== imageKey) {
		setActiveKey(imageKey);
		setRevealed(new Set());
	}

	// Surface mistakes early in dev when fractional coords escape [0, 1].
	const warnedRef = React.useRef(false);
	const isDev = typeof process !== "undefined" && process.env.NODE_ENV !== "production";
	if (isDev && !warnedRef.current) {
		const offender = regions.find(
			(r) => r.x < 0 || r.y < 0 || r.x + r.width > 1.0001 || r.y + r.height > 1.0001,
		);
		if (offender) {
			warnedRef.current = true;
			console.warn(
				`[hex-core/ImageOcclusion] Region "${offender.id}" coords escape [0, 1]. Pass fractions, not pixels — e.g. x: 0.42 (not 168).`,
			);
		}
	}

	const toggle = (id: string) => {
		const next = new Set(revealed);
		const reveal = !next.delete(id);
		if (reveal) next.add(id);
		setRevealed(next);
		if (reveal) onRegionReveal?.(id);
	};

	return (
		<div
			{...rest}
			data-hex-image-occlusion
			className={cn("relative inline-block", className)}
		>
			<img
				src={src}
				alt={alt}
				data-hex-image-occlusion-img
				className="block h-auto w-full select-none"
				draggable={false}
			/>
			<div
				data-hex-image-occlusion-overlay
				className="pointer-events-none absolute inset-0"
			>
				{regions.map((r, i) => {
					const isRevealed = revealed.has(r.id);
					return (
						<button
							key={r.id}
							type="button"
							data-hex-image-occlusion-region
							data-region-id={r.id}
							data-revealed={isRevealed}
							aria-pressed={isRevealed}
							aria-label={
								// The label is the answer, so it is only named once revealed.
								isRevealed
									? `Region ${i + 1} revealed${r.label ? `: ${r.label}` : ""}. Activate to hide.`
									: `Region ${i + 1} of ${regions.length}, hidden. Activate to reveal.`
							}
							onClick={() => toggle(r.id)}
							className={cn(
								"pointer-events-auto absolute rounded-sm border-2 transition-all duration-200 ease-out active:scale-[0.98] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
								isRevealed
									? "border-primary/30 bg-transparent hover:border-primary/60"
									: "border-primary bg-primary hover:shadow-md",
							)}
							style={{
								left: `${r.x * 100}%`,
								top: `${r.y * 100}%`,
								width: `${r.width * 100}%`,
								height: `${r.height * 100}%`,
								// Explicit z-index = array index makes stacking deterministic:
								// later array entries always render (and click-catch) on top.
								zIndex: i,
							}}
						/>
					);
				})}
			</div>
		</div>
	);
}

export { ImageOcclusion };
