"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import {
	Dialog,
	DialogClose,
	DialogDescription,
	DialogOverlay,
	DialogPortal,
	DialogTitle,
} from "../dialog/dialog.js";

const MAX_ZOOM = 4;
/** Shortest horizontal finger travel, in pixels, that counts as a swipe. */
const SWIPE_DISTANCE = 50;

/** One picture in a {@link Lightbox}. */
export interface LightboxImage {
	/** Address of the full-size image. */
	src: string;
	/** Text alternative. */
	alt: string;
	/** Text shown under the image. */
	caption?: string;
	/** Address of a small version for the thumbnail row. Defaults to `src`. */
	thumbnail?: string;
}

/** Interface text of a {@link Lightbox}, for translation. */
export interface LightboxLabels {
	/** Accessible name of the dialog. */
	title: string;
	/** Name of the button that closes the viewer. */
	close: string;
	/** Name of the button that moves back. */
	previous: string;
	/** Name of the button that moves ahead. */
	next: string;
	/** Name of the button that enlarges the image. */
	zoomIn: string;
	/** Name of the button that shrinks the image. */
	zoomOut: string;
	/** Name of the scrollable area while the image is enlarged. */
	zoomedImage: string;
	/** Name of the thumbnail list. */
	thumbnails: string;
	/** Announcement and thumbnail name. Positions count from one. */
	position: (position: number, total: number, alt: string) => string;
}

const DEFAULT_LABELS: LightboxLabels = {
	title: "Image viewer",
	close: "Close",
	previous: "Previous image",
	next: "Next image",
	zoomIn: "Zoom in",
	zoomOut: "Zoom out",
	zoomedImage: "Enlarged image, scroll to pan",
	thumbnails: "All images",
	position: (position, total, alt) => `Image ${position} of ${total}${alt ? `: ${alt}` : ""}`,
};

/** Props for {@link Lightbox}. */
export interface LightboxProps {
	/** Pictures to page through, in order. */
	images: readonly LightboxImage[];
	/** Controlled open state. */
	open?: boolean;
	/** Initial open state when uncontrolled. */
	defaultOpen?: boolean;
	/** Called with the next open state. */
	onOpenChange?: (open: boolean) => void;
	/** Controlled position, counted from zero. */
	index?: number;
	/** Initial position when uncontrolled. */
	defaultIndex?: number;
	/** Called with the next position. */
	onIndexChange?: (index: number) => void;
	/** Wraps from the last image to the first. */
	loop?: boolean;
	/** Shows the thumbnail row when there are two images or more. */
	showThumbnails?: boolean;
	/** Interface text to replace. */
	labels?: Partial<LightboxLabels>;
	/** Page content, with a LightboxTrigger for each image that can be opened. */
	children?: React.ReactNode;
}

interface LightboxContextValue {
	images: readonly LightboxImage[];
	openAt: (index: number, trigger: HTMLElement) => void;
}

const LightboxContext = React.createContext<LightboxContextValue | null>(null);

/**
 * Full-screen image viewer with paging, captions, thumbnails and zoom. Focus
 * stays inside while it is open and returns to the trigger after.
 * @example
 * ```tsx
 * <Lightbox images={[{ src: "/kitchen.jpg", alt: "Kitchen with an oak table" }]}>
 *   <LightboxTrigger index={0} />
 * </Lightbox>
 * ```
 * @returns The children, plus a modal dialog while open.
 */
function Lightbox({
	images,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	index: indexProp,
	defaultIndex = 0,
	onIndexChange,
	loop = false,
	showThumbnails = true,
	labels: labelOverrides,
	children,
}: LightboxProps) {
	const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
	const [internalIndex, setInternalIndex] = React.useState(defaultIndex);
	const returnFocusRef = React.useRef<HTMLElement | null>(null);
	const open = openProp ?? internalOpen;
	const index = Math.min(Math.max(0, indexProp ?? internalIndex), Math.max(0, images.length - 1));

	/**
	 * Report an open state.
	 * @param next - The state wanted
	 */
	function changeOpen(next: boolean): void {
		if (openProp === undefined) setInternalOpen(next);
		onOpenChange?.(next);
	}

	/**
	 * Report a position, unless it is the current one.
	 * @param next - The position wanted
	 */
	function changeIndex(next: number): void {
		if (next === index) return;
		if (indexProp === undefined) setInternalIndex(next);
		onIndexChange?.(next);
	}

	const context: LightboxContextValue = {
		images,
		openAt: (next, trigger) => {
			// Safari does not focus a clicked button, so remember it here.
			returnFocusRef.current = trigger;
			changeIndex(next);
			changeOpen(true);
		},
	};

	return (
		<LightboxContext.Provider value={context}>
			{children}
			<Dialog open={open && images.length > 0} onOpenChange={changeOpen}>
				<LightboxViewer
					images={images}
					index={index}
					onIndexChange={changeIndex}
					loop={loop}
					showThumbnails={showThumbnails}
					labels={{ ...DEFAULT_LABELS, ...labelOverrides }}
					returnFocusRef={returnFocusRef}
				/>
			</Dialog>
		</LightboxContext.Provider>
	);
}

interface LightboxViewerProps {
	images: readonly LightboxImage[];
	index: number;
	onIndexChange: (index: number) => void;
	loop: boolean;
	showThumbnails: boolean;
	labels: LightboxLabels;
	returnFocusRef: { current: HTMLElement | null };
}

/**
 * The dialog itself. It mounts on open, so zoom always starts at 1.
 * @returns The dialog content.
 */
function LightboxViewer({
	images,
	index,
	onIndexChange,
	loop,
	showThumbnails,
	labels,
	returnFocusRef,
}: LightboxViewerProps) {
	// Zoom belongs to one image; paging away drops it.
	const [zoomState, setZoomState] = React.useState({ index, zoom: 1 });
	const zoom = zoomState.index === index ? zoomState.zoom : 1;
	const stageRef = React.useRef<HTMLDivElement>(null);
	const swipeStart = React.useRef<{ x: number; y: number } | null>(null);

	const image = images[index];
	const total = images.length;
	const several = total > 1;
	const canPrevious = several && (loop || index > 0);
	const canNext = several && (loop || index < total - 1);

	// Growth starts from the middle of the picture, not its corner.
	React.useLayoutEffect(() => {
		const stage = stageRef.current;
		if (!stage || zoom === 1) return;
		const sideways = (stage.scrollWidth - stage.clientWidth) / 2;
		stage.scrollLeft = getComputedStyle(stage).direction === "rtl" ? -sideways : sideways;
		stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
	}, [zoom]);

	if (!image) return null;

	const previous = (): void => {
		if (canPrevious) onIndexChange((index - 1 + total) % total);
	};
	const next = (): void => {
		if (canNext) onIndexChange((index + 1) % total);
	};
	const zoomTo = (value: number): void =>
		setZoomState({ index, zoom: Math.min(MAX_ZOOM, Math.max(1, value)) });

	/**
	 * Page and zoom from the keyboard.
	 * @param event - A key press inside the dialog
	 */
	function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		// In the enlarged image these keys scroll, as in any scroll area.
		const panning = event.target === stageRef.current && zoom > 1;
		const mirrored = getComputedStyle(event.currentTarget).direction === "rtl";
		const actions = new Map<string, () => void>([
			["+", () => zoomTo(zoom + 1)],
			["=", () => zoomTo(zoom + 1)],
			["-", () => zoomTo(zoom - 1)],
			["0", () => zoomTo(1)],
		]);
		if (!panning) {
			actions.set("ArrowLeft", mirrored ? next : previous);
			actions.set("ArrowRight", mirrored ? previous : next);
			actions.set("Home", () => onIndexChange(0));
			actions.set("End", () => onIndexChange(total - 1));
		}
		const action = actions.get(event.key);
		if (!action) return;
		event.preventDefault();
		action();
	}

	const iconProps = {
		viewBox: "0 0 24 24",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 2,
		strokeLinecap: "round",
		strokeLinejoin: "round",
		"aria-hidden": true,
	} as const;
	const quietWhenOff = "aria-disabled:pointer-events-none aria-disabled:opacity-50";

	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Content
				// Without a caption there is no description to point to.
				{...(image.caption ? {} : { "aria-describedby": undefined })}
				onKeyDown={handleKeyDown}
				onOpenAutoFocus={(event) => {
					returnFocusRef.current ??=
						document.activeElement instanceof HTMLElement ? document.activeElement : null;
					// Focus the dialog, so its name is read and arrow keys work at once.
					event.preventDefault();
					if (event.target instanceof HTMLElement) event.target.focus();
				}}
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					returnFocusRef.current?.focus();
					returnFocusRef.current = null;
				}}
				className={cn(
					"fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-background outline-none",
					"duration-[var(--duration-normal,200ms)] data-[state=open]:animate-in data-[state=closed]:animate-out motion-reduce:!animate-none",
					"data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
					"data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
				)}
			>
				<DialogTitle className="sr-only">{labels.title}</DialogTitle>
				{/* The Close button sits on the right in every language, so the space is physical. */}
				<div className="flex h-14 shrink-0 items-center gap-[var(--gap-xs,0.25rem)] pl-4 pr-14">
					{several ? (
						<span aria-hidden="true" dir="ltr" className="text-sm tabular-nums text-muted-foreground">
							{index + 1} / {total}
						</span>
					) : null}
					<div className="ms-auto flex items-center">
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label={labels.zoomOut}
							aria-disabled={zoom === 1 || undefined}
							className={quietWhenOff}
							onClick={() => zoomTo(zoom - 1)}
						>
							<svg {...iconProps}>
								<circle cx="11" cy="11" r="7" />
								<path d="m20 20-4-4M8 11h6" />
							</svg>
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label={labels.zoomIn}
							aria-disabled={zoom === MAX_ZOOM || undefined}
							className={quietWhenOff}
							onClick={() => zoomTo(zoom + 1)}
						>
							<svg {...iconProps}>
								<circle cx="11" cy="11" r="7" />
								<path d="m20 20-4-4M8 11h6M11 8v6" />
							</svg>
						</Button>
					</div>
				</div>

				<div className="relative min-h-0 flex-1">
					<div
						ref={stageRef}
						// Focusable at every zoom: a click on the picture puts focus here, and
						// zooming out would otherwise drop it to the page, out of reach of the keys.
						tabIndex={zoom > 1 ? 0 : -1}
						{...(zoom > 1 ? { role: "region", "aria-label": labels.zoomedImage } : {})}
						onTouchStart={(event) => {
							const touch = event.touches[0];
							swipeStart.current =
								zoom === 1 && event.touches.length === 1 && touch
									? { x: touch.clientX, y: touch.clientY }
									: null;
						}}
						onTouchEnd={(event) => {
							const start = swipeStart.current;
							const end = event.changedTouches[0];
							swipeStart.current = null;
							if (!start || !end) return;
							const travel = end.clientX - start.x;
							const drift = end.clientY - start.y;
							if (Math.abs(travel) < SWIPE_DISTANCE || Math.abs(drift) >= Math.abs(travel)) return;
							const mirrored = getComputedStyle(event.currentTarget).direction === "rtl";
							if (travel < 0 !== mirrored) next();
							else previous();
						}}
						className={cn(
							"size-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
							zoom > 1 ? "overflow-auto" : "overflow-hidden",
						)}
					>
						<div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
							<img
								key={index}
								src={image.src}
								alt={image.alt}
								draggable={false}
								onDoubleClick={() => zoomTo(zoom > 1 ? 1 : 2)}
								className={cn(
									"size-full select-none object-contain",
									zoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in",
								)}
							/>
						</div>
					</div>
					{several ? (
						<>
							<Button
								type="button"
								variant="outline"
								size="icon"
								aria-label={labels.previous}
								aria-disabled={canPrevious ? undefined : true}
								onClick={previous}
								className={cn("absolute inset-y-0 start-3 my-auto rounded-full", quietWhenOff)}
							>
								<svg {...iconProps} className="rtl:-scale-x-100">
									<path d="m15 6-6 6 6 6" />
								</svg>
							</Button>
							<Button
								type="button"
								variant="outline"
								size="icon"
								aria-label={labels.next}
								aria-disabled={canNext ? undefined : true}
								onClick={next}
								className={cn("absolute inset-y-0 end-3 my-auto rounded-full", quietWhenOff)}
							>
								<svg {...iconProps} className="rtl:-scale-x-100">
									<path d="m9 6 6 6-6 6" />
								</svg>
							</Button>
						</>
					) : null}
				</div>

				<div className="flex shrink-0 flex-col items-center gap-[var(--space-3,0.75rem)] p-[var(--space-4,1rem)]">
					{image.caption ? (
						<DialogDescription className="max-w-prose text-center text-foreground">
							{image.caption}
						</DialogDescription>
					) : null}
					{several && showThumbnails ? (
						<ul
							aria-label={labels.thumbnails}
							className="m-0 flex max-w-full list-none gap-[var(--gap-sm,0.5rem)] overflow-x-auto p-1.5"
						>
							{images.map((item, position) => (
								<li key={`${position}-${item.src}`} className="shrink-0">
									<button
										// Keeps the current thumbnail in view while paging.
										ref={
											position === index
												? (node) => node?.scrollIntoView({ block: "nearest", inline: "nearest" })
												: undefined
										}
										type="button"
										aria-label={labels.position(position + 1, total, item.alt)}
										aria-current={position === index ? "true" : undefined}
										onClick={() => onIndexChange(position)}
										className={cn(
											"block size-14 overflow-hidden rounded-md outline-2 [outline-style:solid]",
											"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
											"focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]",
											position === index
												? "outline-foreground"
												: "outline-transparent opacity-70 hover:opacity-100 hover:shadow-md",
										)}
									>
										<img src={item.thumbnail ?? item.src} alt="" className="size-full object-cover" />
									</button>
								</li>
							))}
						</ul>
					) : null}
				</div>
				<span role="status" className="sr-only">
					{labels.position(index + 1, total, image.alt)}
				</span>
				{/* On the right in every language, as in Dialog. */}
				<DialogClose asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label={labels.close}
						className="absolute right-2 top-2"
					>
						<svg {...iconProps}>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</Button>
				</DialogClose>
			</DialogPrimitive.Content>
		</DialogPortal>
	);
}

/** Props for {@link LightboxTrigger}. */
export interface LightboxTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	/** Forwarded ref onto the button element. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Position of the image to open, counted from zero. */
	index: number;
	/** Button content. Defaults to the thumbnail, whose alt text then names the button. */
	children?: React.ReactNode;
}

/**
 * Button that opens the {@link Lightbox} it is inside at one image.
 * @returns A button showing the thumbnail, or its children.
 */
function LightboxTrigger({
	index,
	children,
	className,
	onClick,
	ref,
	...props
}: LightboxTriggerProps) {
	const context = React.useContext(LightboxContext);
	if (!context) throw new Error("LightboxTrigger must be used inside Lightbox.");
	const image = context.images[index];
	return (
		<button
			ref={ref}
			type="button"
			aria-haspopup="dialog"
			className={cn(
				"block overflow-hidden rounded-md",
				"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none hover:shadow-md active:scale-[0.98]",
				"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				className,
			)}
			{...props}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) context.openAt(index, event.currentTarget);
			}}
		>
			{children ??
				(image ? (
					<img
						src={image.thumbnail ?? image.src}
						alt={image.alt}
						className="size-full object-cover"
					/>
				) : null)}
		</button>
	);
}

export { Lightbox, LightboxTrigger };
