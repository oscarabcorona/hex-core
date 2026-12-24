"use client";

import useEmblaCarousel from "embla-carousel-react";
import * as React from "react";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { Button, type ButtonProps } from "../../primitives/button/button.js";

/** Direction the slides travel. */
export type CarouselOrientation = "horizontal" | "vertical";

/** Props for {@link Carousel}. */
export interface CarouselProps extends React.HTMLAttributes<HTMLElement> {
	/** Forwarded ref onto the section element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
	/** Accessible name. Leave out the word "carousel", which is announced anyway. */
	"aria-label"?: string;
	/** Direction the slides travel. Vertical needs a height on CarouselContent. */
	orientation?: CarouselOrientation;
	/** Wraps from the last slide to the first. */
	loop?: boolean;
	/** Where the current slide rests when slides are narrower than the view. */
	align?: "start" | "center" | "end";
	/** Controlled position, counted from zero. */
	index?: number;
	/** Initial position when uncontrolled. */
	defaultIndex?: number;
	/** Called with the new position after a button, dot, key, drag or automatic move. */
	onIndexChange?: (index: number) => void;
	/**
	 * Milliseconds between automatic moves. Leave out for none. Rotation pauses
	 * on hover, focus and drag, and does not start for people who prefer reduced
	 * motion. Add a CarouselPlayPause so that everyone can stop it.
	 */
	autoplay?: number;
}

interface CarouselSnapshot {
	selected: number;
	/** Number of resting positions; fewer than the slides when several show at once. */
	count: number;
	canPrevious: boolean;
	canNext: boolean;
}

interface CarouselContextValue extends CarouselSnapshot {
	viewportRef: (node: HTMLElement | null) => void;
	contentId: string;
	orientation: CarouselOrientation;
	/** Whether automatic rotation is set up at all. */
	hasAutoplay: boolean;
	/** Whether rotation is switched on, even if paused for a moment. */
	playing: boolean;
	/** Whether slides are moving by themselves right now. */
	rotating: boolean;
	goTo: (index: number) => void;
	previous: () => void;
	next: () => void;
	togglePlaying: () => void;
}

const EMPTY_SNAPSHOT: CarouselSnapshot = {
	selected: 0,
	count: 0,
	canPrevious: false,
	canNext: false,
};

const CarouselContext = React.createContext<CarouselContextValue | null>(null);
const CarouselItemContext = React.createContext<{ position: number; total: number } | null>(null);

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Widgets inside a slide that use the arrow keys themselves. */
const ARROW_KEY_WIDGETS =
	"input,textarea,select,audio,video,[contenteditable],[role=slider],[role=spinbutton],[role=listbox],[role=menu],[role=radiogroup],[role=tablist],[role=grid],[role=tree]";

/**
 * Listen for a change of the reduced-motion setting.
 * @param onChange - Called when it changes
 * @returns A function that stops listening
 */
function subscribeReducedMotion(onChange: () => void): () => void {
	const query = window.matchMedia(REDUCED_MOTION);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

/**
 * Read the carousel a part belongs to.
 * @param part - Name of the part, for the error message
 * @returns The carousel state
 */
function useCarouselContext(part: string): CarouselContextValue {
	const context = React.useContext(CarouselContext);
	if (!context) throw new Error(`${part} must be used inside Carousel.`);
	return context;
}

/**
 * Slides that move by button, dot, arrow key, swipe or timer.
 * @example
 * ```tsx
 * <Carousel aria-label="Customer stories">
 *   <CarouselContent>
 *     <CarouselItem>First story</CarouselItem>
 *     <CarouselItem>Second story</CarouselItem>
 *   </CarouselContent>
 *   <CarouselPrevious />
 *   <CarouselNext />
 * </Carousel>
 * ```
 * @returns A section with the carousel role description.
 */
function Carousel({
	orientation = "horizontal",
	loop = false,
	align = "start",
	index,
	defaultIndex = 0,
	onIndexChange,
	autoplay,
	className,
	dir,
	ref,
	children,
	onKeyDown,
	onFocus,
	onBlur,
	onPointerEnter,
	onPointerLeave,
	...props
}: CarouselProps) {
	const contentId = React.useId();
	const [direction, setDirection] = React.useState<"ltr" | "rtl">("ltr");
	const [snapshot, setSnapshot] = React.useState<CarouselSnapshot>(EMPTY_SNAPSHOT);
	// The engine restarts at `startIndex` when an option changes, so the new
	// options carry the current slide. It stays put otherwise: changing it on
	// every move would restart the engine every time.
	const optionKey = [orientation, loop, align, direction].join();
	const [start, setStart] = React.useState({ optionKey, index: index ?? defaultIndex });
	const startIndex = start.optionKey !== optionKey && snapshot.count > 0 ? snapshot.selected : start.index;
	if (start.optionKey !== optionKey) setStart({ optionKey, index: startIndex });
	const [viewportRef, api] = useEmblaCarousel({
		axis: orientation === "vertical" ? "y" : "x",
		loop,
		align,
		direction,
		startIndex,
	});
	const reducedMotion = React.useSyncExternalStore(
		subscribeReducedMotion,
		() => window.matchMedia(REDUCED_MOTION).matches,
		() => false,
	);
	/** What the person chose with the play button; null until they choose. */
	const [choice, setChoice] = React.useState<boolean | null>(null);
	const [hovered, setHovered] = React.useState(false);
	const [focused, setFocused] = React.useState(false);
	const [dragging, setDragging] = React.useState(false);

	const hasAutoplay = autoplay !== undefined && autoplay > 0;
	const playing = hasAutoplay && (choice ?? !reducedMotion);
	const rotating = playing && !hovered && !focused && !dragging && snapshot.count > 1;
	const { selected } = snapshot;

	// Read inside the engine's listeners, which outlive the render they were
	// added in.
	const latest = React.useRef({ index, onIndexChange });
	React.useEffect(() => {
		latest.current = { index, onIndexChange };
	});

	React.useEffect(() => {
		if (!api) return;
		const read = (): void =>
			setDirection(getComputedStyle(api.rootNode()).direction === "rtl" ? "rtl" : "ltr");
		read();
		// The direction is inherited, so a change anywhere above counts.
		const observer = new MutationObserver(read);
		observer.observe(document, { attributes: true, attributeFilter: ["dir"], subtree: true });
		return () => observer.disconnect();
	}, [api, dir]);

	React.useEffect(() => {
		if (!api) return;
		let previousSelected = api.selectedScrollSnap();
		const sync = (): void => {
			setSnapshot({
				selected: api.selectedScrollSnap(),
				count: api.scrollSnapList().length,
				canPrevious: api.canScrollPrev(),
				canNext: api.canScrollNext(),
			});
		};
		const handleSelect = (): void => {
			sync();
			const current = api.selectedScrollSnap();
			if (current === previousSelected) return;
			previousSelected = current;
			// Moving to where the parent asked is not news to the parent.
			if (current !== latest.current.index) latest.current.onIndexChange?.(current);
		};
		const startDrag = (): void => setDragging(true);
		const endDrag = (): void => setDragging(false);
		sync();
		api.on("select", handleSelect).on("reInit", handleSelect);
		api.on("pointerDown", startDrag).on("pointerUp", endDrag);
		return () => {
			api.off("select", handleSelect).off("reInit", handleSelect);
			api.off("pointerDown", startDrag).off("pointerUp", endDrag);
		};
	}, [api]);

	// Depends on `selected` too, so that a move the parent did not accept is undone.
	React.useEffect(() => {
		if (!api || index === undefined || index === api.selectedScrollSnap()) return;
		api.scrollTo(index, reducedMotion);
	}, [api, index, selected, reducedMotion]);

	// Depends on `selected`, so that a manual move restarts the wait.
	React.useEffect(() => {
		if (!api || !rotating || autoplay === undefined) return;
		const timer = setInterval(() => {
			if (api.canScrollNext()) api.scrollNext(reducedMotion);
			else api.scrollTo(0, reducedMotion);
		}, autoplay);
		return () => clearInterval(timer);
	}, [api, rotating, autoplay, selected, reducedMotion]);

	const context: CarouselContextValue = {
		...snapshot,
		viewportRef,
		contentId,
		orientation,
		hasAutoplay,
		playing,
		rotating,
		goTo: (target) => api?.scrollTo(target, reducedMotion),
		previous: () => api?.scrollPrev(reducedMotion),
		next: () => api?.scrollNext(reducedMotion),
		togglePlaying: () => {
			setChoice(!playing);
			// The pointer and focus are on the button that was just pressed.
			// Pressing it means "move now", so neither may hold the slides back.
			setHovered(false);
			setFocused(false);
		},
	};

	/**
	 * Move with the arrow keys that match the direction of travel.
	 * @param event - A key press inside the carousel
	 */
	function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
		onKeyDown?.(event);
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const { target } = event;
		// A dialog opened from a slide sends its keys here through React.
		if (!(target instanceof Element) || !event.currentTarget.contains(target)) return;
		if (target.closest(ARROW_KEY_WIDGETS)) return;
		const [back, forward] =
			orientation === "vertical"
				? ["ArrowUp", "ArrowDown"]
				: direction === "rtl"
					? ["ArrowRight", "ArrowLeft"]
					: ["ArrowLeft", "ArrowRight"];
		if (event.key === back) context.previous();
		else if (event.key === forward) context.next();
		else return;
		event.preventDefault();
	}

	return (
		<CarouselContext.Provider value={context}>
			<section
				ref={ref}
				dir={dir}
				aria-roledescription="carousel"
				data-orientation={orientation}
				className={cn("relative flex w-full flex-col gap-[var(--space-3,0.75rem)]", className)}
				{...props}
				onKeyDown={handleKeyDown}
				onFocus={(event) => {
					onFocus?.(event);
					setFocused(true);
				}}
				onBlur={(event) => {
					onBlur?.(event);
					if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
				}}
				onPointerEnter={(event) => {
					onPointerEnter?.(event);
					if (event.pointerType !== "touch") setHovered(true);
				}}
				onPointerLeave={(event) => {
					onPointerLeave?.(event);
					setHovered(false);
				}}
			>
				{children}
			</section>
		</CarouselContext.Provider>
	);
}

/** Props for {@link CarouselContent}. */
export interface CarouselContentProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the visible window around the slides. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** CarouselItem elements, as direct children. */
	children?: React.ReactNode;
	/** Builds the announcement after a move. Positions count from one. */
	getAnnouncement?: (position: number, total: number) => string;
}

/**
 * The window that shows the slides. Set a height on it when vertical.
 * @returns The clipped window and a live region that announces moves.
 */
function CarouselContent({
	children,
	className,
	getAnnouncement = (position, total) => `Slide ${position} of ${total}`,
	ref,
	...props
}: CarouselContentProps) {
	const { viewportRef, contentId, orientation, rotating, selected, count } =
		useCarouselContext("CarouselContent");
	const slides = React.Children.toArray(children);
	// The first position is not a move, so nothing is announced on load.
	const [announced, setAnnounced] = React.useState<{ last: number; moved: boolean }>({
		last: selected,
		moved: false,
	});
	if (count > 0 && announced.last !== selected) setAnnounced({ last: selected, moved: true });

	const setViewport = useMergedRef(viewportRef, ref);

	return (
		<>
			<div ref={setViewport} id={contentId} className={cn("overflow-hidden", className)} {...props}>
				<div
					className={cn(
						"flex",
						orientation === "vertical"
							? "-mt-[var(--space-4,1rem)] h-[calc(100%+var(--space-4,1rem))] touch-pan-x flex-col"
							: "-ms-[var(--space-4,1rem)] touch-pan-y",
					)}
				>
					{slides.map((slide, index) => (
						<CarouselItemContext.Provider
							key={React.isValidElement(slide) ? slide.key : index}
							value={{ position: index + 1, total: slides.length }}
						>
							{slide}
						</CarouselItemContext.Provider>
					))}
				</div>
			</div>
			<span aria-live={rotating ? "off" : "polite"} className="sr-only">
				{announced.moved && !rotating ? getAnnouncement(selected + 1, count) : ""}
			</span>
		</>
	);
}

/** Props for {@link CarouselItem}. */
export interface CarouselItemProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the slide element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * One slide. It fills the window; set a smaller basis to show several at once.
 * @returns A group with the slide role description, named by its position.
 */
function CarouselItem({ className, ref, ...props }: CarouselItemProps) {
	const { orientation } = useCarouselContext("CarouselItem");
	const place = React.useContext(CarouselItemContext);
	return (
		<div
			ref={ref}
			role="group"
			aria-roledescription="slide"
			aria-label={place ? `${place.position} of ${place.total}` : undefined}
			className={cn(
				"min-w-0 shrink-0 grow-0 basis-full",
				orientation === "vertical" ? "pt-[var(--space-4,1rem)]" : "ps-[var(--space-4,1rem)]",
				className,
			)}
			{...props}
		/>
	);
}

/** Props for {@link CarouselPrevious} and {@link CarouselNext}. */
export interface CarouselArrowProps extends Omit<ButtonProps, "asChild" | "loading" | "ref"> {
	/** Forwarded ref onto the button element. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Accessible name of the button. */
	label?: string;
}

/**
 * Shared body of the two arrow buttons.
 * @returns A round icon button.
 */
function CarouselArrow({
	forward,
	label,
	className,
	onClick,
	ref,
	...props
}: CarouselArrowProps & { forward: boolean }) {
	const { orientation, contentId, canPrevious, canNext, previous, next } = useCarouselContext(
		forward ? "CarouselNext" : "CarouselPrevious",
	);
	const available = forward ? canNext : canPrevious;
	return (
		<Button
			ref={ref}
			type="button"
			variant="outline"
			size="icon"
			aria-label={label}
			aria-controls={contentId}
			// Not `disabled`: that would drop focus when the last slide is reached.
			aria-disabled={available ? undefined : true}
			className={cn(
				"rounded-full aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-reduce:transition-none",
				className,
			)}
			{...props}
			onClick={(event) => {
				onClick?.(event);
				if (event.defaultPrevented || !available) return;
				if (forward) next();
				else previous();
			}}
		>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
				className={orientation === "vertical" ? "rotate-90" : "rtl:-scale-x-100"}
			>
				<path d={forward ? "m9 6 6 6-6 6" : "m15 6-6 6 6 6"} />
			</svg>
		</Button>
	);
}

/**
 * Button that moves back one slide.
 * @returns An icon button.
 */
function CarouselPrevious({ label = "Previous slide", ...props }: CarouselArrowProps) {
	return <CarouselArrow forward={false} label={label} {...props} />;
}

/**
 * Button that moves ahead one slide.
 * @returns An icon button.
 */
function CarouselNext({ label = "Next slide", ...props }: CarouselArrowProps) {
	return <CarouselArrow forward label={label} {...props} />;
}

/** Props for {@link CarouselDots}. */
export interface CarouselDotsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Forwarded ref onto the group element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Accessible name of the group. */
	label?: string;
	/** Builds the name of one dot. Positions count from one. */
	getDotLabel?: (position: number) => string;
}

/**
 * One button per resting position, with the current one marked.
 * @returns A group of buttons.
 */
function CarouselDots({
	label = "Choose slide",
	getDotLabel = (position) => `Go to slide ${position}`,
	className,
	ref,
	...props
}: CarouselDotsProps) {
	const { count, selected, goTo, contentId } = useCarouselContext("CarouselDots");
	return (
		<div
			ref={ref}
			role="group"
			aria-label={label}
			className={cn("flex min-h-6 flex-wrap items-center justify-center", className)}
			{...props}
		>
			{Array.from({ length: count }, (_, index) => (
				<button
					key={index}
					type="button"
					aria-label={getDotLabel(index + 1)}
					aria-controls={contentId}
					aria-current={index === selected ? "true" : undefined}
					onClick={() => goTo(index)}
					className={cn(
						"group flex size-6 items-center justify-center rounded-full",
						"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
						"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]",
					)}
				>
					<span
						className={cn(
							"h-2 rounded-full forced-colors:bg-[ButtonText] transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
							// Width as well as color marks the current dot.
							index === selected
								? "w-4 bg-foreground"
								: "w-2 bg-foreground/50 group-hover:bg-foreground/70",
						)}
					/>
				</button>
			))}
		</div>
	);
}

/** Props for {@link CarouselPlayPause}. */
export interface CarouselPlayPauseProps extends Omit<ButtonProps, "asChild" | "loading" | "ref"> {
	/** Forwarded ref onto the button element. Needs React 19. */
	ref?: React.Ref<HTMLButtonElement>;
	/** Accessible name while the slides are set to move. */
	pauseLabel?: string;
	/** Accessible name while they are stopped. */
	playLabel?: string;
}

/**
 * Stops and starts automatic rotation. Place it before the slides, so that it
 * is the first control reached with Tab.
 * @returns An icon button, or nothing when the carousel has no autoplay.
 */
function CarouselPlayPause({
	pauseLabel = "Stop slide rotation",
	playLabel = "Start slide rotation",
	className,
	onClick,
	ref,
	...props
}: CarouselPlayPauseProps) {
	const { hasAutoplay, playing, togglePlaying } = useCarouselContext("CarouselPlayPause");
	if (!hasAutoplay) return null;
	return (
		<Button
			ref={ref}
			type="button"
			variant="outline"
			size="icon"
			aria-label={playing ? pauseLabel : playLabel}
			className={cn("rounded-full motion-reduce:transition-none", className)}
			{...props}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) togglePlaying();
			}}
		>
			<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
				<path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} />
			</svg>
		</Button>
	);
}

export {
	Carousel,
	CarouselContent,
	CarouselDots,
	CarouselItem,
	CarouselNext,
	CarouselPlayPause,
	CarouselPrevious,
};
