"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";
import { FocusTrap } from "../../primitives/focus-trap/focus-trap.js";
import { Portal } from "../../primitives/portal/portal.js";
import { useControllable } from "../../_shared/use-controllable.js";

/** Side of the target the card goes on. `start` and `end` follow the reading direction. */
export type TourSide = "top" | "bottom" | "start" | "end";

/** One stop of a {@link Tour}. */
export interface TourStep {
	/** CSS selector or ref of the element to point at. Without one the card is centered. */
	target?: string | React.RefObject<HTMLElement | null>;
	/** Heading of the step. */
	title: React.ReactNode;
	/** Explanation under the heading. */
	content?: React.ReactNode;
	/** Preferred side. Another one is used when the card does not fit. */
	side?: TourSide;
}

/** Texts used by a {@link Tour}'s controls. */
export interface TourLabels {
	/** Button to the next step. */
	next: string;
	/** Button to the previous step. */
	back: string;
	/** Button that leaves the tour early. */
	skip: string;
	/** Button on the last step. */
	finish: string;
	/** Progress text, given the step number from 1 and the total. */
	progress: (step: number, total: number) => string;
}

/** Props for {@link Tour}. */
export interface TourProps {
	/** Steps in order. */
	steps: TourStep[];
	/** Open state, when controlled. */
	open?: boolean;
	/** Whether the tour starts open. */
	defaultOpen?: boolean;
	/** Called when the tour asks to open or close. */
	onOpenChange?: (open: boolean) => void;
	/** Current step from 0, when controlled. */
	step?: number;
	/** Step to start at, from 0. */
	defaultStep?: number;
	/** Called when the user moves to another step, and when closing resets the tour. */
	onStepChange?: (step: number) => void;
	/** Called when the user finishes the last step. */
	onComplete?: () => void;
	/** Called when the user leaves early, by the skip button or Escape. */
	onSkip?: () => void;
	/** Space in pixels between the target and its highlight. */
	padding?: number;
	/** Replacement texts for the controls. */
	labels?: Partial<TourLabels>;
	/** Extra class names on the card. */
	className?: string;
	/** Ref to the card. Null while the tour is closed. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/** Rectangle in window coordinates. */
interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** Where the highlight and the card go. `target` is null when there is nothing to point at. */
interface TourLayout {
	target: Box | null;
	left: number;
	top: number;
}

type PhysicalSide = "top" | "bottom" | "left" | "right";

const GAP = 12;
const MARGIN = 8;

const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

const DEFAULT_LABELS: TourLabels = {
	next: "Next",
	back: "Back",
	skip: "Skip tour",
	finish: "Done",
	progress: (step, total) => `Step ${step} of ${total}`,
};

/**
 * Find a step's element. An invalid selector counts as a missing target, so a
 * typo can't crash the page.
 * @param target - Selector or ref.
 * @returns The element, or null when it isn't in the page.
 */
function resolveTarget(target: TourStep["target"]): Element | null {
	if (target === undefined) return null;
	if (typeof target !== "string") return target.current?.isConnected ? target.current : null;
	try {
		return document.querySelector(target);
	} catch {
		return null;
	}
}

/**
 * Place the card beside the target: the preferred side, its opposite, then
 * any side with room. With no target, or no room anywhere, it is centered on
 * the free axis and kept inside the window.
 * @param target - Highlight box, or null.
 * @param card - Card size.
 * @param view - Window size.
 * @param side - Preferred side.
 * @returns The card's top left corner.
 */
function placeCard(
	target: Box | null,
	card: { width: number; height: number },
	view: { width: number; height: number },
	side: PhysicalSide,
) {
	const keepIn = (value: number, size: number, limit: number) =>
		Math.max(MARGIN, Math.min(value, limit - size - MARGIN));
	if (!target) {
		return {
			left: keepIn((view.width - card.width) / 2, card.width, view.width),
			top: keepIn((view.height - card.height) / 2, card.height, view.height),
		};
	}
	const room = {
		top: target.top - card.height,
		bottom: view.height - target.top - target.height - card.height,
		left: target.left - card.width,
		right: view.width - target.left - target.width - card.width,
	};
	const order: PhysicalSide[] = [side, OPPOSITE[side], "bottom", "top", "right", "left"];
	const chosen = order.find((candidate) => room[candidate] >= GAP + MARGIN) ?? side;
	const centerX = target.left + (target.width - card.width) / 2;
	const centerY = target.top + (target.height - card.height) / 2;
	const spots = {
		top: { left: centerX, top: target.top - card.height - GAP },
		bottom: { left: centerX, top: target.top + target.height + GAP },
		left: { left: target.left - card.width - GAP, top: centerY },
		right: { left: target.left + target.width + GAP, top: centerY },
	};
	return {
		left: keepIn(spots[chosen].left, card.width, view.width),
		top: keepIn(spots[chosen].top, card.height, view.height),
	};
}

/**
 * Compare two layouts, to skip renders that would change nothing.
 * @param a - Previous layout.
 * @param b - Next layout.
 * @returns True when they are equal.
 */
function sameLayout(a: TourLayout | null, b: TourLayout) {
	return (
		a !== null &&
		a.left === b.left &&
		a.top === b.top &&
		a.target?.left === b.target?.left &&
		a.target?.top === b.target?.top &&
		a.target?.width === b.target?.width &&
		a.target?.height === b.target?.height
	);
}

/**
 * Guided tour that highlights one element at a time and explains it.
 *
 * Each step scrolls its target into view and moves focus to the card. The
 * page behind can't be used meanwhile. Escape or the skip button leaves, and
 * focus returns to where it was. A step whose target is missing shows its card
 * in the center, and moves to the target if it appears. It also works over an
 * open Dialog, which stays open behind it.
 * @example
 * ```tsx
 * <Tour open={open} onOpenChange={setOpen} steps={[
 *   { target: "#search", title: "Search", content: "Find any order." },
 * ]} />
 * ```
 * @returns The tour in a portal, or `null` while closed.
 */
function Tour({
	steps,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	step: stepProp,
	defaultStep = 0,
	onStepChange,
	onComplete,
	onSkip,
	...props
}: TourProps) {
	const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
	const [step, setStep] = useControllable(stepProp, defaultStep, onStepChange);

	const index = Math.max(0, Math.min(step, steps.length - 1));
	const current = steps[index];
	if (!open || !current) return null;

	/**
	 * Close the tour, ready to start over next time.
	 * @param callback - What to report.
	 */
	const end = (callback?: () => void) => {
		callback?.();
		setOpen(false);
		if (index !== defaultStep) setStep(defaultStep);
	};

	return (
		<Portal>
			<TourLayer
				{...props}
				step={current}
				index={index}
				total={steps.length}
				onBack={() => setStep(index - 1)}
				onNext={() => (index === steps.length - 1 ? end(onComplete) : setStep(index + 1))}
				onSkip={() => end(onSkip)}
			/>
		</Portal>
	);
}

interface TourLayerProps extends Pick<TourProps, "padding" | "labels" | "className" | "ref"> {
	step: TourStep;
	index: number;
	total: number;
	onBack: () => void;
	onNext: () => void;
	onSkip: () => void;
}

/**
 * The open tour: scrim, highlight and card.
 * @returns The tour's elements.
 */
function TourLayer({
	step,
	index,
	total,
	padding = 6,
	labels,
	className,
	ref,
	onBack,
	onNext,
	onSkip,
}: TourLayerProps) {
	const text = { ...DEFAULT_LABELS, ...labels };
	const id = React.useId();
	const cardRef = React.useRef<HTMLElement | null>(null);
	// React 18 gives FocusTrap no `ref`, so the card is looked up from the layer.
	// Children are already in the page when this runs, and effects run later.
	const setLayer = React.useCallback((layer: HTMLDivElement | null) => {
		cardRef.current = layer?.querySelector<HTMLElement>("[data-tour-card]") ?? null;
	}, []);
	const [layout, setLayout] = React.useState<TourLayout | null>(null);
	const onSkipRef = React.useRef(onSkip);
	const { target, side = "bottom" } = step;

	React.useEffect(() => {
		onSkipRef.current = onSkip;
	});

	React.useLayoutEffect(() => {
		const card = cardRef.current;
		if (!card) return;
		let frame = 0;
		let element: Element | null = null;
		const resizes = new ResizeObserver(() => schedule());

		/** Measure everything, following the target if it came, went or was replaced. */
		const update = () => {
			frame = 0;
			const found = resolveTarget(target);
			if (found !== element) {
				if (element) resizes.unobserve(element);
				element = found;
				if (found) {
					resizes.observe(found);
					const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
					found.scrollIntoView({
						block: "center",
						inline: "nearest",
						behavior: reduced ? "instant" : "smooth",
					});
				}
			}
			const rect = found?.getBoundingClientRect();
			// An element that is present but hidden has no size.
			const box =
				rect && (rect.width > 0 || rect.height > 0)
					? {
							left: rect.left - padding,
							top: rect.top - padding,
							width: rect.width + padding * 2,
							height: rect.height + padding * 2,
						}
					: null;
			const rtl = getComputedStyle(document.documentElement).direction === "rtl";
			const physical: PhysicalSide =
				side === "start"
					? rtl
						? "right"
						: "left"
					: side === "end"
						? rtl
							? "left"
							: "right"
						: side;
			const next = {
				target: box,
				...placeCard(
					box,
					{ width: card.offsetWidth, height: card.offsetHeight },
					{ width: document.documentElement.clientWidth, height: window.innerHeight },
					physical,
				),
			};
			setLayout((current) => (sameLayout(current, next) ? current : next));
		};
		const schedule = () => {
			if (frame === 0) frame = requestAnimationFrame(update);
		};

		update();
		resizes.observe(card);
		const changes = new MutationObserver(schedule);
		changes.observe(document.body, { childList: true, subtree: true });
		window.addEventListener("resize", schedule);
		// Capture also hears scrolling inside nested containers.
		window.addEventListener("scroll", schedule, { capture: true, passive: true });
		return () => {
			cancelAnimationFrame(frame);
			resizes.disconnect();
			changes.disconnect();
			window.removeEventListener("resize", schedule);
			window.removeEventListener("scroll", schedule, { capture: true });
		};
	}, [target, side, padding, index]);

	// Moving focus to the card makes screen readers read the new step.
	React.useEffect(() => {
		const card = cardRef.current;
		card?.focus({ preventScroll: true });
		// A dialog underneath may pull focus back once, when it leaves the dialog.
		if (document.activeElement !== card) card?.focus({ preventScroll: true });
	}, [index]);

	// On the document, since a click on the scrim can leave focus on the body.
	React.useEffect(() => {
		const skip = (event: KeyboardEvent) => {
			event.preventDefault();
			onSkipRef.current();
		};
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !event.defaultPrevented) skip(event);
		};
		/**
		 * Take Escape before a dialog under the tour does: those listen on the
		 * document in the capture phase. An open menu or combobox in the card
		 * still gets it first.
		 * @param event - Key event.
		 */
		const handleFirst = (event: KeyboardEvent) => {
			const { target } = event;
			if (event.key !== "Escape" || !(target instanceof Element)) return;
			if (target !== document.body && !cardRef.current?.contains(target)) return;
			if (target.closest("[aria-expanded='true']")) return;
			event.stopPropagation();
			skip(event);
		};
		window.addEventListener("keydown", handleFirst, true);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleFirst, true);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, []);

	const box = layout?.target;
	const isLast = index === total - 1;

	return (
		<div
			ref={setLayer}
			className="fixed inset-0 z-50"
			// An open Radix dialog turns pointer events off for the rest of the page,
			// and takes a press or focus outside of it as a reason to act. Neither
			// may reach it from here.
			style={{ pointerEvents: "auto" }}
			onPointerDown={(event) => event.stopPropagation()}
			onFocus={(event) => event.stopPropagation()}
			onBlur={(event) => event.stopPropagation()}
		>
			{box ? (
				// One ring drawn far outward dims everything but the target.
				<div
					data-tour-highlight=""
					className="pointer-events-none absolute rounded-md outline-2 outline-ring [outline-style:solid] shadow-[0_0_0_200vmax_hsl(var(--background)/0.8)]"
					style={box}
				/>
			) : (
				<div className="absolute inset-0 bg-background/80" />
			)}
			<FocusTrap
				ref={ref}
				data-tour-card=""
				initialFocus={cardRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby={`${id}-title`}
				aria-describedby={step.content === undefined ? undefined : `${id}-content`}
				className={cn(
					"absolute w-80 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-md border border-foreground/[0.08] bg-popover p-[var(--space-4,1rem)] text-popover-foreground shadow-lg",
					"focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
					// Not `invisible`: a hidden card could not take focus.
					layout === null && "opacity-0",
					className,
				)}
				style={{ left: layout?.left ?? 0, top: layout?.top ?? 0 }}
			>
				<p className="text-xs text-muted-foreground">{text.progress(index + 1, total)}</p>
				<h2 id={`${id}-title`} className="mt-1 font-semibold">
					{step.title}
				</h2>
				{step.content !== undefined && (
					<div id={`${id}-content`} className="mt-1 text-sm text-muted-foreground">
						{step.content}
					</div>
				)}
				<div className="mt-[var(--space-4,1rem)] flex flex-wrap items-center gap-[var(--gap-sm,0.5rem)]">
					{!isLast && (
						<Button variant="ghost" size="sm" onClick={onSkip}>
							{text.skip}
						</Button>
					)}
					<div className="ms-auto flex gap-[var(--gap-sm,0.5rem)]">
						{index > 0 && (
							<Button variant="outline" size="sm" onClick={onBack}>
								{text.back}
							</Button>
						)}
						<Button size="sm" onClick={onNext}>
							{isLast ? text.finish : text.next}
						</Button>
					</div>
				</div>
			</FocusTrap>
		</div>
	);
}

export { Tour };
