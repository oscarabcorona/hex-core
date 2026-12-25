"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Portal } from "../../primitives/portal/portal.js";
import { useControllable } from "../../_shared/use-controllable.js";

/** Position and size of a {@link FloatingPanel}, in pixels from the top left of its area. */
export interface FloatingPanelBounds {
	/** Distance from the left edge. */
	x: number;
	/** Distance from the top edge. */
	y: number;
	/** Panel width. */
	width: number;
	/** Panel height while not minimized. */
	height: number;
}

/** Texts used by a {@link FloatingPanel}'s controls. */
export interface FloatingPanelLabels {
	/** Name of the move handle. */
	move: string;
	/** Name of the resize handle. */
	resize: string;
	/** Name of the minimize button. */
	minimize: string;
	/** Name of the close button. */
	close: string;
	/** Keyboard help read with both handles. */
	hint: string;
}

/** Props for {@link FloatingPanel}. */
export interface FloatingPanelProps extends Omit<
	React.HTMLAttributes<HTMLDivElement>,
	"title" | "role"
> {
	/** Heading in the title bar. It names the panel. */
	title: React.ReactNode;
	/** Open state, when controlled. */
	open?: boolean;
	/** Whether the panel starts open. */
	defaultOpen?: boolean;
	/** Called when the panel asks to open or close. */
	onOpenChange?: (open: boolean) => void;
	/** Position and size, when controlled. */
	bounds?: FloatingPanelBounds;
	/** Starting position and size. */
	defaultBounds?: FloatingPanelBounds;
	/** Called while the panel is moved or resized. */
	onBoundsChange?: (bounds: FloatingPanelBounds) => void;
	/** Minimized state, when controlled. */
	minimized?: boolean;
	/** Whether the panel starts minimized. */
	defaultMinimized?: boolean;
	/** Called when the panel is minimized or restored. */
	onMinimizedChange?: (minimized: boolean) => void;
	/** Smallest width in pixels. */
	minWidth?: number;
	/** Smallest height in pixels. */
	minHeight?: number;
	/** Whether the panel can be resized. */
	resizable?: boolean;
	/**
	 * Positioned element to stay inside and render into. Defaults to the window.
	 * Inside a modal dialog, pass the dialog's content: the rest of the page is
	 * blocked there, a panel outside of the dialog included.
	 */
	boundary?: React.RefObject<HTMLElement | null>;
	/** Replacement texts for the controls. */
	labels?: Partial<FloatingPanelLabels>;
	/** Ref to the panel. Null while closed. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/** Width and height of the area the panel must stay in. */
interface Area {
	width: number;
	height: number;
}

type Gesture = "move" | "resize";

const HEADER_HEIGHT = 44;
const STEP = 10;
const LARGE_STEP = 50;

const DEFAULT_BOUNDS: FloatingPanelBounds = { x: 24, y: 24, width: 360, height: 280 };

const DEFAULT_LABELS: FloatingPanelLabels = {
	move: "Move panel",
	resize: "Resize panel",
	minimize: "Minimize panel",
	close: "Close panel",
	hint: "Use the arrow keys. Hold Shift for larger steps.",
};

const ARROWS: Partial<Record<string, readonly [number, number]>> = {
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
	ArrowDown: [0, 1],
};

const CONTROL_CLASS = [
	"inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground",
	"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none hover:bg-accent hover:text-accent-foreground hover:shadow-sm active:scale-[0.98]",
	"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
].join(" ");

/**
 * Limit a number to a range. The minimum wins when the range is empty.
 * @param value - Number to limit.
 * @param min - Lower limit.
 * @param max - Upper limit.
 * @returns The limited number.
 */
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/**
 * Window that floats over the page without blocking it. Drag the title bar to
 * move it and the corner to resize it, or use the arrow keys on either
 * handle. It always stays inside the window or `boundary`.
 *
 * Opening it from a control moves focus in, and closing it gives focus back.
 * A panel that is open from the start leaves focus alone; when it closes, focus
 * goes to the element the user came from, if there was one.
 * @returns A non-modal dialog, or `null` while closed.
 */
function FloatingPanel({
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	boundary,
	...props
}: FloatingPanelProps) {
	const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
	const [openedLater, setOpenedLater] = React.useState(false);

	// Remember whether the panel has ever been closed, to tell an opening the
	// user caused from one that came with the page.
	React.useEffect(() => {
		if (!open) setOpenedLater(true);
	}, [open]);

	if (!open) return null;
	return (
		<Portal container={boundary}>
			<PanelWindow
				{...props}
				boundary={boundary}
				takeFocus={openedLater}
				onClose={() => setOpen(false)}
			/>
		</Portal>
	);
}

interface PanelWindowProps extends Omit<
	FloatingPanelProps,
	"open" | "defaultOpen" | "onOpenChange"
> {
	takeFocus: boolean;
	onClose: () => void;
}

/**
 * The open panel. Mounted only while open, so its effects mark the opening
 * and the closing.
 * @returns The panel's elements.
 */
function PanelWindow({
	title,
	bounds: boundsProp,
	defaultBounds = DEFAULT_BOUNDS,
	onBoundsChange,
	minimized: minimizedProp,
	defaultMinimized = false,
	onMinimizedChange,
	minWidth = 200,
	minHeight = 120,
	resizable = true,
	boundary,
	labels,
	takeFocus,
	onClose,
	className,
	style,
	children,
	onKeyDown,
	onFocusCapture,
	ref,
	...props
}: PanelWindowProps) {
	const text = { ...DEFAULT_LABELS, ...labels };
	const id = React.useId();
	const panelRef = React.useRef<HTMLDivElement>(null);
	const bodyRef = React.useRef<HTMLDivElement>(null);
	/** Where focus was before it entered the panel. */
	const cameFrom = React.useRef<HTMLElement | null>(null);
	/** Last element focused in the panel, or in a menu it opened elsewhere in the page. */
	const lastInside = React.useRef<EventTarget | null>(null);
	const hadFocus = React.useRef(false);
	const onCloseRef = React.useRef(onClose);
	const [overflowing, setOverflowing] = React.useState(false);
	const gesture = React.useRef<{
		kind: Gesture;
		pointerId: number;
		x: number;
		y: number;
		from: FloatingPanelBounds;
	} | null>(null);
	const [wanted, setWanted] = useControllable(boundsProp, defaultBounds, onBoundsChange);
	const [minimized, setMinimized] = useControllable(
		minimizedProp,
		defaultMinimized,
		onMinimizedChange,
	);
	const [area, setArea] = React.useState<Area | null>(null);

	React.useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
		ref,
		() => panelRef.current,
	);

	React.useLayoutEffect(() => {
		const element = boundary?.current;
		const update = () =>
			setArea(
				element
					? { width: element.clientWidth, height: element.clientHeight }
					: { width: document.documentElement.clientWidth, height: window.innerHeight },
			);
		update();
		window.addEventListener("resize", update);
		const observer = element ? new ResizeObserver(update) : null;
		if (element) observer?.observe(element);
		return () => {
			window.removeEventListener("resize", update);
			observer?.disconnect();
		};
	}, [boundary]);

	React.useEffect(() => {
		onCloseRef.current = onClose;
	});

	// Layout cleanup runs while the panel is still in the page.
	React.useLayoutEffect(() => {
		const panel = panelRef.current;
		return () => {
			const current = document.activeElement;
			hadFocus.current = current !== null && (panel?.contains(current) || current === lastInside.current);
		};
	}, []);

	React.useEffect(() => {
		const opener = document.activeElement;
		if (takeFocus) panelRef.current?.focus({ preventScroll: true });
		return () => {
			if (!hadFocus.current) return;
			// Focusing an element that is gone or disabled does nothing.
			for (const element of [cameFrom.current, takeFocus ? opener : null]) {
				if (!(element instanceof HTMLElement) || element === document.body) continue;
				element.focus();
				if (document.activeElement === element) return;
			}
		};
	}, [takeFocus]);

	// A dialog around the panel listens for Escape on the document in the capture
	// phase, before the panel's own handler. There the panel has to be faster.
	React.useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const { target } = event;
			const panel = panelRef.current;
			if (event.key !== "Escape" || !(target instanceof Element) || !panel?.contains(target)) return;
			if (!panel.parentElement?.closest("[role=dialog],[role=alertdialog]")) return;
			if (target.closest("[aria-expanded='true']")) return;
			event.preventDefault();
			event.stopPropagation();
			onCloseRef.current();
		};
		window.addEventListener("keydown", handleKeyDown, true);
		return () => window.removeEventListener("keydown", handleKeyDown, true);
	}, []);

	// Content that has to scroll must be reachable by keyboard.
	React.useLayoutEffect(() => {
		const body = bodyRef.current;
		if (!body) return;
		const measure = () =>
			setOverflowing(body.scrollHeight > body.clientHeight || body.scrollWidth > body.clientWidth);
		const resizes = new ResizeObserver(measure);
		const watch = () => {
			resizes.disconnect();
			resizes.observe(body);
			for (const child of body.children) resizes.observe(child);
			measure();
		};
		watch();
		const changes = new MutationObserver(watch);
		changes.observe(body, { childList: true, characterData: true, subtree: true });
		return () => {
			resizes.disconnect();
			changes.disconnect();
		};
	}, []);

	/**
	 * Fit bounds inside the area. The wanted bounds are kept as they are, so a
	 * panel squeezed by a small window grows back with it.
	 * @param next - Bounds to fit.
	 * @returns Bounds that are fully visible.
	 */
	const fit = (next: FloatingPanelBounds): FloatingPanelBounds => {
		if (!area) return next;
		const width = Math.min(Math.max(next.width, minWidth), area.width);
		const height = Math.min(Math.max(next.height, minHeight), area.height);
		return {
			width,
			height,
			x: clamp(next.x, 0, area.width - width),
			y: clamp(next.y, 0, area.height - (minimized ? HEADER_HEIGHT : height)),
		};
	};
	const shown = fit(wanted);

	/**
	 * Move or resize from a starting point. Resizing stops at the area's edge
	 * instead of pushing the panel back.
	 * @param kind - What the gesture changes.
	 * @param from - Bounds when the gesture began.
	 * @param dx - Horizontal distance.
	 * @param dy - Vertical distance.
	 */
	const change = (kind: Gesture, from: FloatingPanelBounds, dx: number, dy: number) => {
		if (kind === "move") {
			setWanted(fit({ ...from, x: from.x + dx, y: from.y + dy }));
			return;
		}
		const maxWidth = area ? area.width - from.x : Infinity;
		const maxHeight = area ? area.height - from.y : Infinity;
		setWanted(
			fit({
				...from,
				width: clamp(from.width + dx, minWidth, maxWidth),
				height: clamp(from.height + dy, minHeight, maxHeight),
			}),
		);
	};

	/**
	 * Stop the drag when the pointer that started it goes away.
	 * @param event - Pointer event
	 */
	const endGesture = (event: React.PointerEvent<HTMLElement>) => {
		if (gesture.current?.pointerId === event.pointerId) gesture.current = null;
	};

	/**
	 * Pointer handlers for a drag surface. Capture keeps the drag going when
	 * the pointer leaves it.
	 * @param kind - What dragging changes.
	 * @returns Props for the surface.
	 */
	const dragProps = (kind: Gesture) => ({
		onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
			const target = event.target;
			// Capturing here would swallow the click on a title bar button.
			if (
				event.button !== 0 ||
				(target instanceof Element && target.closest("[data-panel-action]"))
			)
				return;
			// A second finger must not take over the drag.
			if (gesture.current && !event.isPrimary) return;
			event.currentTarget.setPointerCapture(event.pointerId);
			gesture.current = {
				kind,
				pointerId: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				from: shown,
			};
		},
		onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
			const current = gesture.current;
			if (current?.kind !== kind || current.pointerId !== event.pointerId) return;
			change(kind, current.from, event.clientX - current.x, event.clientY - current.y);
		},
		onPointerUp: endGesture,
		onPointerCancel: endGesture,
	});

	/**
	 * Arrow-key handler for a handle.
	 * @param kind - What the arrows change.
	 * @returns The handler.
	 */
	const arrowKeys = (kind: Gesture) => (event: React.KeyboardEvent) => {
		const direction = ARROWS[event.key];
		if (!direction) return;
		event.preventDefault();
		const step = event.shiftKey ? LARGE_STEP : STEP;
		change(kind, shown, direction[0] * step, direction[1] * step);
	};

	return (
		<div
			{...props}
			ref={panelRef}
			role="dialog"
			aria-labelledby={`${id}-title`}
			tabIndex={-1}
			data-minimized={minimized || undefined}
			className={cn(
				"z-40 flex flex-col overflow-hidden rounded-md border border-foreground/[0.08] bg-popover text-popover-foreground shadow-lg",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				boundary ? "absolute" : "fixed",
				className,
			)}
			style={{
				...style,
				left: shown.x,
				top: shown.y,
				width: shown.width,
				height: minimized ? HEADER_HEIGHT : shown.height,
			}}
			// Capture, since a menu may move focus again while it handles the event.
			onFocusCapture={(event) => {
				onFocusCapture?.(event);
				const from = event.relatedTarget;
				const fromInside = from === lastInside.current || event.currentTarget.contains(from);
				if (from instanceof HTMLElement && !fromInside) cameFrom.current = from;
				lastInside.current = event.target;
			}}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				if (event.key !== "Escape" || event.defaultPrevented) return;
				event.preventDefault();
				onClose();
			}}
		>
			<div
				{...dragProps("move")}
				className={cn(
					"flex h-11 shrink-0 cursor-move touch-none select-none items-center gap-1 px-[var(--space-2,0.5rem)]",
					!minimized && "border-b border-border",
				)}
			>
				<button
					type="button"
					aria-label={text.move}
					aria-describedby={`${id}-hint`}
					onKeyDown={arrowKeys("move")}
					className={cn(CONTROL_CLASS, "cursor-move")}
				>
					<PanelIcon d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
				</button>
				<h2 id={`${id}-title`} className="min-w-0 flex-1 truncate text-sm font-medium">
					{title}
				</h2>
				<button
					type="button"
					data-panel-action=""
					aria-label={text.minimize}
					aria-pressed={minimized}
					onClick={() => setMinimized(!minimized)}
					className={CONTROL_CLASS}
				>
					<PanelIcon d={minimized ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
				</button>
				<button
					type="button"
					data-panel-action=""
					aria-label={text.close}
					onClick={onClose}
					className={CONTROL_CLASS}
				>
					<PanelIcon d="M18 6 6 18M6 6l12 12" />
				</button>
			</div>
			<span id={`${id}-hint`} hidden>
				{text.hint}
			</span>
			{/* Kept mounted while minimized, so its state survives. */}
			<div
				ref={bodyRef}
				hidden={minimized}
				// Still focusable by script when it fits, so focus is not lost when it stops scrolling.
				tabIndex={overflowing ? 0 : -1}
				role={overflowing ? "region" : undefined}
				aria-labelledby={overflowing ? `${id}-title` : undefined}
				className="min-h-0 flex-1 overflow-auto p-[var(--space-4,1rem)] text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
			>
				{children}
			</div>
			{resizable && !minimized && (
				<button
					type="button"
					aria-label={text.resize}
					aria-describedby={`${id}-hint`}
					{...dragProps("resize")}
					onKeyDown={arrowKeys("resize")}
					className={cn(
						CONTROL_CLASS,
						"absolute bottom-0 right-0 size-6 cursor-se-resize touch-none",
					)}
				>
					<PanelIcon d="M20 10 10 20M20 16l-4 4" />
				</button>
			)}
		</div>
	);
}

/**
 * Small stroke icon.
 * @param props - Path data.
 * @returns A decorative svg.
 */
function PanelIcon({ d }: { d: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-4"
			aria-hidden="true"
		>
			<path d={d} />
		</svg>
	);
}

export { FloatingPanel };
