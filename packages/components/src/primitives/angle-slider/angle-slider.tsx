"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { useFormReset } from "../../_shared/use-form-reset.js";
import { cn } from "../../lib/utils.js";

const angleSliderVariants = cva(
	[
		"relative inline-flex shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-full border border-input bg-background text-foreground",
		"shadow-sm inset-ring-1 inset-ring-foreground/[0.06]",
		"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
		"hover:border-ring/50 hover:shadow-md active:cursor-grabbing",
		"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
		"aria-[invalid=true]:border-destructive",
		"aria-disabled:pointer-events-none aria-disabled:opacity-50",
	].join(" "),
	{
		variants: {
			size: {
				sm: "size-16 text-xs",
				md: "size-24 text-sm",
				lg: "size-36 text-lg",
			},
		},
		defaultVariants: { size: "md" },
	},
);

/**
 * Drop floating point noise, such as 0.30000000000000004.
 * @returns The number with at most 10 decimals
 */
function trim(value: number): number {
	return Number(value.toFixed(10));
}

/**
 * Snap an angle to a step and wrap it into the range 0 to 359.
 * @param angle - Any angle in degrees, negative or above 360 included
 * @param step - Step size in degrees
 * @returns The wrapped angle
 */
function normalizeAngle(angle: number, step: number): number {
	const wrapped = ((angle % 360) + 360) % 360;
	const snapped = trim(Math.round(wrapped / step) * step);
	return snapped >= 360 ? 0 : snapped;
}

/** Props for {@link AngleSlider}. */
export interface AngleSliderProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role">,
		VariantProps<typeof angleSliderVariants> {
	/** Forwarded ref onto the root `role="slider"` element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Controlled angle in degrees, 0 to 359. 0 is at the top and angles grow clockwise. */
	value?: number;
	/** Angle on first render when uncontrolled. Default `0`. */
	defaultValue?: number;
	/** Called with the new angle on every change, including while dragging. */
	onValueChange?: (value: number) => void;
	/** Called once with the final angle when a drag ends or a key changes it. */
	onValueCommit?: (value: number) => void;
	/** Degrees per arrow key press, and the grid that dragging snaps to. Default `1`. */
	step?: number;
	/** Degrees per Page Up, Page Down or Shift + arrow. Default `15`. */
	largeStep?: number;
	/** Form field name. The angle is submitted under it. */
	name?: string;
	/** Disable the control. */
	disabled?: boolean;
	/** Text shown in the center and announced. Default: `45°`. */
	formatValue?: (value: number) => string;
	/** Replaces the text in the center of the dial. */
	children?: React.ReactNode;
}

/**
 * Default text for an angle.
 * @returns The angle with a degree sign
 */
function defaultFormatValue(value: number): string {
	return `${value}°`;
}

/**
 * A circular slider for a direction or rotation from 0 to 359 degrees. It
 * wraps around, so there is no dead end at the top.
 * @example
 * ```tsx
 * <AngleSlider aria-label="Gradient angle" defaultValue={45} step={5} />
 * ```
 * @returns A dial with a draggable handle.
 */
export function AngleSlider({
	ref,
	value: valueProp,
	defaultValue = 0,
	onValueChange,
	onValueCommit,
	step = 1,
	largeStep = 15,
	name,
	size,
	disabled = false,
	formatValue = defaultFormatValue,
	className,
	children,
	onKeyDown,
	onPointerDown,
	onPointerMove,
	onPointerUp,
	onPointerCancel,
	...props
}: AngleSliderProps) {
	const [innerValue, setInnerValue] = React.useState(defaultValue);
	const value = valueProp ?? innerValue;
	/** The last angle of the drag in progress, or null when not dragging. */
	const dragRef = React.useRef<number | null>(null);
	const centerRef = React.useRef<HTMLSpanElement>(null);
	// The last step before the top.
	const max = trim((Math.ceil(trim(360 / step)) - 1) * step);

	// A form reset does not reach React state, so go back to the default here.
	useFormReset(centerRef, () => {
		dragRef.current = null;
		setInnerValue(defaultValue);
	});

	const change = (next: number, previous = value) => {
		if (next === previous) return;
		if (valueProp === undefined) setInnerValue(next);
		onValueChange?.(next);
	};

	const angleAt = (event: React.PointerEvent<HTMLDivElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		const x = event.clientX - (box.left + box.width / 2);
		const y = event.clientY - (box.top + box.height / 2);
		// The exact center has no direction, so it keeps the current angle.
		if (x === 0 && y === 0) return dragRef.current ?? value;
		return normalizeAngle((Math.atan2(x, -y) * 180) / Math.PI, step);
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented || disabled) return;
		// A large step below `step` would snap straight back to the current angle.
		const pageStep = Math.max(largeStep, step);
		const arrowStep = event.shiftKey ? pageStep : step;
		let angle: number;
		const move = (delta: number) => {
			const next = trim(value + delta);
			// One step past either end lands on the other end, even when `step`
			// does not divide 360. A value below the first step stops at 0 first.
			if (Math.abs(delta) === step && next > max) return 0;
			if (Math.abs(delta) === step && next < 0) return value > 0 ? 0 : max;
			return normalizeAngle(next, step);
		};
		switch (event.key) {
			case "ArrowUp":
			case "ArrowRight":
				angle = move(arrowStep);
				break;
			case "ArrowDown":
			case "ArrowLeft":
				angle = move(-arrowStep);
				break;
			case "PageUp":
				angle = move(pageStep);
				break;
			case "PageDown":
				angle = move(-pageStep);
				break;
			case "Home":
				angle = 0;
				break;
			case "End":
				angle = max;
				break;
			default:
				return;
		}
		event.preventDefault();
		change(angle);
		if (angle !== value) onValueCommit?.(angle);
	};

	const endDrag = () => {
		if (dragRef.current === null) return;
		const final = dragRef.current;
		dragRef.current = null;
		onValueCommit?.(final);
	};

	return (
		<div
			ref={ref}
			role="slider"
			tabIndex={disabled ? undefined : 0}
			aria-valuemin={0}
			aria-valuemax={max}
			aria-valuenow={value}
			aria-valuetext={formatValue(value)}
			aria-disabled={disabled || undefined}
			className={cn(angleSliderVariants({ size }), className)}
			onKeyDown={handleKeyDown}
			onPointerDown={(event) => {
				onPointerDown?.(event);
				if (event.defaultPrevented || disabled || event.button !== 0) return;
				event.currentTarget.setPointerCapture(event.pointerId);
				event.currentTarget.focus({ preventScroll: true });
				const angle = angleAt(event);
				dragRef.current = angle;
				change(angle);
			}}
			onPointerMove={(event) => {
				onPointerMove?.(event);
				const previous = dragRef.current;
				if (previous === null) return;
				const angle = angleAt(event);
				dragRef.current = angle;
				// Several moves can arrive before a render, so `value` may be behind.
				change(angle, previous);
			}}
			onPointerUp={(event) => {
				onPointerUp?.(event);
				endDrag();
			}}
			onPointerCancel={(event) => {
				onPointerCancel?.(event);
				endDrag();
			}}
			{...props}
		>
			{/* The arm spans the dial and turns with the value; the handle sits at its top. */}
			<span
				aria-hidden="true"
				data-slot="arm"
				className="pointer-events-none absolute inset-0"
				style={{ transform: `rotate(${value}deg)` }}
			>
				<span
					className={cn(
						"absolute left-1/2 top-1 -translate-x-1/2 rounded-full border-2 border-primary bg-background shadow-md",
						// The small dial has no room for more beside its label.
						size === "sm" ? "size-2.5" : "size-4",
					)}
				/>
				{size === "sm" ? null : (
					<span className="absolute left-1/2 top-5 h-[12%] w-0.5 -translate-x-1/2 rounded-full bg-primary" />
				)}
			</span>
			<span
				ref={centerRef}
				aria-hidden="true"
				className="pointer-events-none font-medium tabular-nums"
			>
				{children ?? formatValue(value)}
			</span>
			{name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null}
		</div>
	);
}
