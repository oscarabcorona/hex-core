"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link CompareSlider}. */
export interface CompareSliderProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "children"> {
	/** Forwarded ref onto the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Content of the first side: the start when horizontal, the top when vertical. */
	before: React.ReactNode;
	/** Content of the second side. It sets the size, so give both sides the same one. */
	after: React.ReactNode;
	/** Name of the first side, shown on it and announced. */
	beforeLabel?: string;
	/** Name of the second side, shown on it and announced. */
	afterLabel?: string;
	/** Hides the visible names. They are still announced. */
	hideLabels?: boolean;
	/** Controlled divider position, 0 to 100, from the start edge or the bottom edge. */
	value?: number;
	/** Initial divider position when uncontrolled. */
	defaultValue?: number;
	/** Called with the next position. */
	onValueChange?: (value: number) => void;
	/** Distance one arrow key press moves the divider. Page Up and Page Down move ten times as far. */
	step?: number;
	/** Direction the divider travels. */
	orientation?: "horizontal" | "vertical";
	/** Locks the divider. */
	disabled?: boolean;
	/** Accessible name of the slider. */
	label?: string;
}

/**
 * Limit a position to the track.
 * @param value - The position
 * @returns A whole-tenth value from 0 to 100
 */
function clampPosition(value: number): number {
	return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value * 10) / 10)) : 50;
}

/**
 * Lays one version over another, with a divider to drag between them.
 * @example
 * ```tsx
 * <CompareSlider
 *   before={<img src="/draft.png" alt="First draft of the poster" />}
 *   after={<img src="/final.png" alt="Final poster" />}
 * />
 * ```
 * @returns Both versions and a divider with the slider role.
 */
function CompareSlider({
	before,
	after,
	beforeLabel = "Before",
	afterLabel = "After",
	hideLabels = false,
	value: valueProp,
	defaultValue = 50,
	onValueChange,
	step = 1,
	orientation = "horizontal",
	disabled = false,
	label = "Comparison position",
	className,
	style,
	onPointerDown,
	onPointerMove,
	ref,
	...props
}: CompareSliderProps) {
	const [internalValue, setInternalValue] = React.useState(defaultValue);
	const handleRef = React.useRef<HTMLDivElement>(null);
	const value = clampPosition(valueProp ?? internalValue);
	const vertical = orientation === "vertical";

	/**
	 * Report a position, unless it is the current one.
	 * @param next - The position wanted
	 */
	function moveTo(next: number): void {
		const clamped = clampPosition(next);
		if (clamped === value) return;
		if (valueProp === undefined) setInternalValue(clamped);
		onValueChange?.(clamped);
	}

	/**
	 * Move the divider under the pointer.
	 * @param event - A pointer event on the root
	 */
	function followPointer(event: React.PointerEvent<HTMLDivElement>): void {
		const root = event.currentTarget;
		const box = root.getBoundingClientRect();
		const length = vertical ? box.height : box.width;
		if (length === 0) return;
		const fromStart = vertical ? box.bottom - event.clientY : event.clientX - box.left;
		const mirrored = !vertical && getComputedStyle(root).direction === "rtl";
		const share = (fromStart / length) * 100;
		moveTo(mirrored ? 100 - share : share);
	}

	/**
	 * Start a drag anywhere on the surface.
	 * @param event - The pointer press
	 */
	function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
		onPointerDown?.(event);
		if (disabled || event.button !== 0 || event.defaultPrevented) return;
		// Stops the browser from dragging the image or selecting text instead.
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		handleRef.current?.focus({ preventScroll: true });
		followPointer(event);
	}

	/**
	 * Continue a drag.
	 * @param event - The pointer movement
	 */
	function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
		onPointerMove?.(event);
		if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
		followPointer(event);
	}

	/**
	 * Apply the slider keys.
	 * @param event - A key press on the divider
	 */
	function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
		if (disabled) return;
		const mirrored = !vertical && getComputedStyle(event.currentTarget).direction === "rtl";
		const right = mirrored ? -step : step;
		const moves = new Map<string, number>([
			["ArrowRight", value + right],
			["ArrowLeft", value - right],
			["ArrowUp", value + step],
			["ArrowDown", value - step],
			["PageUp", value + step * 10],
			["PageDown", value - step * 10],
			["Home", 0],
			["End", 100],
		]);
		const next = moves.get(event.key);
		if (next === undefined) return;
		event.preventDefault();
		moveTo(next);
	}

	const position: React.CSSProperties & Record<"--compare", string> = {
		"--compare": `${value}%`,
		...style,
	};
	const tag =
		"pointer-events-none absolute rounded-md bg-background/90 px-[var(--space-2,0.5rem)] py-0.5 text-xs font-medium text-foreground shadow-sm";
	const media = "[&>img]:block [&>img]:size-full [&>img]:object-cover [&>svg]:block [&>svg]:size-full";

	return (
		<div
			ref={ref}
			data-orientation={orientation}
			data-disabled={disabled || undefined}
			className={cn(
				"relative w-full select-none overflow-hidden rounded-md",
				vertical ? "touch-pan-x" : "touch-pan-y",
				!disabled && (vertical ? "cursor-ns-resize" : "cursor-ew-resize"),
				className,
			)}
			style={position}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			{...props}
		>
			<div
				className={cn(
					// Opaque, so the other side never shows through a transparent image.
					"absolute inset-0 z-[1] bg-background",
					media,
					vertical
						? "[clip-path:inset(0_0_var(--compare)_0)]"
						: "ltr:[clip-path:inset(0_calc(100%-var(--compare))_0_0)] rtl:[clip-path:inset(0_0_0_calc(100%-var(--compare)))]",
				)}
			>
				{before}
				{hideLabels ? null : (
					<span aria-hidden="true" className={cn(tag, "start-2 top-2")}>
						{beforeLabel}
					</span>
				)}
			</div>
			<div className={cn("relative size-full", media)}>
				{after}
				{hideLabels ? null : (
					<span aria-hidden="true" className={cn(tag, "bottom-2 end-2")}>
						{afterLabel}
					</span>
				)}
			</div>
			<div
				ref={handleRef}
				role="slider"
				tabIndex={disabled ? -1 : 0}
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={value}
				aria-valuetext={`${Math.round(value)}% ${vertical ? afterLabel : beforeLabel}`}
				aria-orientation={orientation}
				aria-disabled={disabled || undefined}
				onKeyDown={handleKeyDown}
				className={cn(
					"group absolute z-[2] flex items-center justify-center outline-none",
					vertical
						? "inset-x-0 bottom-[var(--compare)] h-8 translate-y-1/2 flex-col"
						: "inset-y-0 start-[var(--compare)] w-8 ltr:-translate-x-1/2 rtl:translate-x-1/2",
				)}
			>
				<span
					aria-hidden="true"
					className={cn("absolute bg-background shadow-sm", vertical ? "h-0.5 w-full" : "h-full w-0.5")}
				/>
				<span
					aria-hidden="true"
					className={cn(
						"relative flex size-8 items-center justify-center rounded-full border border-foreground/15 bg-background text-foreground shadow-md",
						"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
						"group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2",
						"forced-colors:group-focus-visible:[outline:2px_solid_CanvasText] forced-colors:group-focus-visible:outline-offset-2",
						disabled ? "opacity-60" : "group-hover:shadow-lg group-active:scale-[0.98]",
					)}
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className={cn("size-4", vertical && "rotate-90")}
					>
						<path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
					</svg>
				</span>
			</div>
		</div>
	);
}

export { CompareSlider };
