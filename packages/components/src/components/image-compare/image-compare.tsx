"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

export interface ImageCompareProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
	/** First picture (left side). An `<img>` or your framework's image component, with alt text. */
	before: React.ReactNode;
	/** Second picture (right side). */
	after: React.ReactNode;
	/** Label on the first picture. */
	beforeLabel?: string;
	/** Label on the second picture. */
	afterLabel?: string;
	/** `slider` lays one picture over the other with a movable divider; `side-by-side` shows both. */
	mode?: "slider" | "side-by-side";
	/** Where the divider starts, 0–100. */
	defaultPosition?: number;
	/** Width divided by height of each picture's frame. */
	ratio?: number;
	/** Accessible name of the divider control. */
	"aria-label"?: string;
}

const frame =
	"overflow-hidden bg-muted [&_img]:size-full [&_img]:object-cover [&_img]:object-top";

/** Corner label naming one of the two pictures. */
function PictureLabel({ children, className }: { children: string; className?: string }) {
	return (
		<span
			className={cn(
				"pointer-events-none absolute top-2 rounded-md bg-background/90 px-2 py-1 text-xs font-medium text-foreground shadow-sm",
				className,
			)}
		>
			{children}
		</span>
	);
}

/**
 * Compare two versions of one picture: a design against the built page, or a
 * photo before and after an edit. The divider is a native range input, so it
 * works by drag, tap and arrow keys.
 * @returns A figure with both pictures.
 */
function ImageCompare({
	before,
	after,
	beforeLabel = "Before",
	afterLabel = "After",
	mode = "slider",
	defaultPosition = 50,
	ratio = 16 / 10,
	"aria-label": ariaLabel = `Compare ${beforeLabel} and ${afterLabel}`,
	className,
	...rest
}: ImageCompareProps) {
	const [position, setPosition] = React.useState(() => Math.min(100, Math.max(0, defaultPosition)));

	if (mode === "side-by-side") {
		return (
			<figure
				aria-label={ariaLabel}
				className={cn("grid gap-4 sm:grid-cols-2", className)}
				{...rest}
			>
				{[
					{ label: beforeLabel, picture: before },
					{ label: afterLabel, picture: after },
				].map(({ label, picture }) => (
					<div key={label} className="flex min-w-0 flex-col gap-2">
						<span className="text-sm font-medium text-foreground">{label}</span>
						<div
							className={cn(frame, "rounded-lg border border-border")}
							style={{ aspectRatio: ratio }}
						>
							{picture}
						</div>
					</div>
				))}
			</figure>
		);
	}

	return (
		<figure
			className={cn("relative w-full rounded-lg border border-border", frame, className)}
			{...rest}
			style={{ aspectRatio: ratio, ...rest.style }}
		>
			<div className="absolute inset-0">{after}</div>
			<div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
				{before}
			</div>
			{position > 15 ? <PictureLabel className="left-2">{beforeLabel}</PictureLabel> : null}
			{position < 85 ? <PictureLabel className="right-2">{afterLabel}</PictureLabel> : null}
			<input
				type="range"
				min={0}
				max={100}
				value={position}
				onChange={(event) => setPosition(event.currentTarget.valueAsNumber)}
				aria-label={ariaLabel}
				aria-valuetext={`${position}% ${beforeLabel}, ${100 - position}% ${afterLabel}`}
				className="peer absolute inset-0 m-0 size-full cursor-ew-resize touch-pan-y opacity-0"
			/>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-background shadow-md peer-focus-visible:[&>span]:ring-2 peer-focus-visible:[&>span]:ring-ring peer-focus-visible:[&>span]:ring-offset-2"
				style={{ left: `${position}%` }}
			>
				<span className="absolute left-1/2 top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md">
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="size-4"
					>
						<path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
					</svg>
				</span>
			</div>
		</figure>
	);
}
ImageCompare.displayName = "ImageCompare";

export { ImageCompare };
