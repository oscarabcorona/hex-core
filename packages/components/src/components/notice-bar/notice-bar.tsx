"use client";

import { cva } from "class-variance-authority";
import * as React from "react";
import { useMergedRef } from "../../_shared/use-merged-ref.js";
import { cn } from "../../lib/utils.js";
import { Button } from "../../primitives/button/button.js";

/** What a notice bar reports. Drives its icon and color. */
export type NoticeBarTone = "info" | "warning" | "error";

/** Word that says each tone to screen readers, before the text. */
export type NoticeBarLabels = Record<NoticeBarTone, string>;

const noticeBarVariants = cva(
	[
		"z-40 grid w-full grid-rows-[0fr] bg-background text-sm text-foreground opacity-0",
		"data-[state=open]:grid-rows-[1fr] data-[state=open]:opacity-100",
		"transition-[grid-template-rows,opacity] duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none",
	].join(" "),
	{
		variants: {
			side: { top: "", bottom: "" },
			sticky: { true: "sticky", false: "relative" },
		},
		compoundVariants: [
			{ side: "top", sticky: true, className: "top-0" },
			{ side: "bottom", sticky: true, className: "bottom-0" },
		],
		defaultVariants: { side: "top", sticky: true },
	},
);

const noticeBarBoxVariants = cva(
	"flex flex-wrap items-center gap-x-[var(--space-3,0.75rem)] gap-y-[var(--space-2,0.5rem)] px-[var(--space-4,1rem)] py-[var(--space-2,0.5rem)]",
	{
		variants: {
			// Room for a notch or a home indicator, on pages that draw under them.
			side: {
				top: "border-b pt-[max(var(--space-2,0.5rem),env(safe-area-inset-top))]",
				bottom: "border-t pb-[max(var(--space-2,0.5rem),env(safe-area-inset-bottom))]",
			},
			tone: {
				info: "border-[hsl(var(--chart-3,var(--primary))/0.5)] bg-[hsl(var(--chart-3,var(--primary))/0.08)]",
				warning: "border-[hsl(var(--chart-4,var(--primary))/0.6)] bg-[hsl(var(--chart-4,var(--primary))/0.1)]",
				error: "border-destructive/50 bg-destructive/5",
			},
		},
	},
);

const TONE: Record<NoticeBarTone, { icon: string; path: string }> = {
	info: { icon: "text-[hsl(var(--chart-3,var(--primary)))]", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01" },
	// The amber of the border is too light for a thin icon on a light page.
	warning: { icon: "text-foreground", path: "M12 3.5 2.5 20h19zM12 10v4.5M12 17h.01" },
	error: { icon: "text-destructive", path: "M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v4.5M12 16h.01" },
};

const DEFAULT_LABELS: NoticeBarLabels = { info: "Info", warning: "Warning", error: "Error" };

/** How long the announcement stays in the page. Then only the bar itself can be read. */
const ANNOUNCEMENT_MS = 5000;

/** Props for {@link NoticeBar}. */
export interface NoticeBarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "role"> {
	/** Whether the condition is true. The bar shows for as long as it is. Default `true`. */
	open?: boolean;
	/** What the bar reports. Default `info`. */
	tone?: NoticeBarTone;
	/** Edge it sits at. Put a top bar before the content and a bottom bar after it. Default `top`. */
	side?: "top" | "bottom";
	/** Stay in view while the content scrolls, and publish the height. Default `true`. */
	sticky?: boolean;
	/** Replaces the icon of the tone. Pass `null` for no icon. */
	icon?: React.ReactNode;
	/** The one thing the user can do about it: a small button or a link. */
	action?: React.ReactNode;
	/** Show a close button. A closed bar comes back when the condition starts again, or its tone changes. */
	closable?: boolean;
	/** Called when the user closes the bar. */
	onClose?: () => void;
	/** Accessible name of the close button. */
	closeLabel?: string;
	/** Text to announce instead of the visible one. A new text is announced again. */
	announcement?: string;
	/** Replacement words for the tones, for translation. */
	labels?: Partial<NoticeBarLabels>;
	/** Accessible name of the bar. Default `Notice`. */
	"aria-label"?: string;
	/** The text of the bar. */
	children: React.ReactNode;
	/** Ref to the root element, which is always in the page. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/** The sticky bars in the page, to share one variable per side of a scroll container. */
const bars = new Map<HTMLElement, { scroller: HTMLElement; side: "top" | "bottom"; height: number }>();

/**
 * Find the element a sticky bar sticks to. A bar in a panel of its own must
 * not move the header of the page.
 * @param bar - The bar
 * @returns The closest element that scrolls or clips, else `<html>`
 */
function findScroller(bar: HTMLElement): HTMLElement {
	const page = bar.ownerDocument;
	for (let node = bar.parentElement; node && node !== page.body; node = node.parentElement) {
		if (/auto|scroll|hidden/.test(getComputedStyle(node).overflowY)) return node;
	}
	return page.documentElement;
}

/**
 * Write the height of the tallest bar of a side to its scroll container.
 * @param scroller - The scroll container
 * @param side - The side to update
 */
function publishHeight(scroller: HTMLElement, side: "top" | "bottom") {
	const sharing = [...bars.values()].filter((bar) => bar.scroller === scroller && bar.side === side);
	const height = Math.max(0, ...sharing.map((bar) => bar.height));
	if (height > 0) scroller.style.setProperty(`--notice-bar-${side}`, `${height}px`);
	else scroller.style.removeProperty(`--notice-bar-${side}`);
}

/**
 * How long the element's transitions run.
 * @param element - The element
 * @returns Milliseconds, or 0 without a transition
 */
function transitionTime(element: HTMLElement): number {
	const { transitionProperty, transitionDuration } = getComputedStyle(element);
	if (transitionProperty === "none") return 0;
	const times = transitionDuration
		.split(",")
		.map((part) => Number.parseFloat(part) * (part.trim().endsWith("ms") ? 1 : 1000));
	return Math.max(0, ...times.filter(Number.isFinite));
}

interface NoticeBarContentProps
	extends Pick<NoticeBarProps, "icon" | "action" | "closable" | "closeLabel" | "aria-label" | "children"> {
	tone: NoticeBarTone;
	side: "top" | "bottom";
	toneLabel: string;
	textRef: React.Ref<HTMLDivElement>;
	onCloseClick: () => void;
	leaving: boolean;
}

/**
 * What the bar shows. It holds still while the bar goes away, since the caller
 * may already have dropped the text.
 */
const NoticeBarContent = React.memo(
	({
		tone,
		side,
		toneLabel,
		icon,
		action,
		closable,
		closeLabel,
		textRef,
		onCloseClick,
		children,
		"aria-label": ariaLabel,
	}: NoticeBarContentProps) => (
		<div role="region" aria-label={ariaLabel} className={noticeBarBoxVariants({ side, tone })}>
			<div className="flex min-w-[min(12rem,100%)] flex-1 items-start gap-[var(--space-2,0.5rem)]">
				{icon === null ? null : (
					<span
						aria-hidden="true"
						className={cn("flex h-5 shrink-0 items-center [&_svg]:size-4", TONE[tone].icon)}
					>
						{icon ?? (
							<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<path d={TONE[tone].path} />
							</svg>
						)}
					</span>
				)}
				<div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
					<span className="sr-only">{toneLabel}: </span>
					<div ref={textRef} className="contents">
						{children}
					</div>
				</div>
			</div>
			{action}
			{closable ? (
				<Button variant="ghost" size="icon" className="size-8" aria-label={closeLabel} onClick={onCloseClick}>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						aria-hidden="true"
					>
						<path d="M18 6 6 18M6 6l12 12" />
					</svg>
				</Button>
			) : null}
		</div>
	),
	(_, next) => next.leaving,
);
NoticeBarContent.displayName = "NoticeBarContent";

/**
 * A quiet bar that stays for as long as something is true: offline, changes
 * not saved, a trial that ends.
 *
 * Keep it mounted and drive it with `open`. It is announced politely when it
 * appears and when its tone changes, not when it renders again. While sticky it
 * publishes its height as `--notice-bar-top` or `--notice-bar-bottom` on its
 * scroll container (`<html>` for the page), for other sticky parts to stay
 * clear of it.
 * @example
 * ```tsx
 * <NoticeBar open={!online} tone="warning" action={<Button size="sm" onClick={retry}>Try again</Button>}>
 *   You are offline. Changes are kept on this device.
 * </NoticeBar>
 * <header className="sticky top-[var(--notice-bar-top,0px)]">…</header>
 * ```
 * @returns The bar, or an empty element of no height while nothing is wrong.
 */
function NoticeBar({
	ref,
	open = true,
	tone = "info",
	side = "top",
	sticky = true,
	icon,
	action,
	closable = false,
	onClose,
	closeLabel = "Close",
	announcement,
	labels,
	children,
	className,
	onFocusCapture,
	"aria-label": ariaLabel = "Notice",
	...props
}: NoticeBarProps) {
	/** Tone the user closed the bar at, until the condition ends. */
	const [closedTone, setClosedTone] = React.useState<NoticeBarTone | null>(null);
	if (closedTone !== null && (!open || closedTone !== tone)) setClosedTone(null);
	const visible = open && closedTone !== tone;

	const [wasVisible, setWasVisible] = React.useState(visible);
	const [leaving, setLeaving] = React.useState(false);
	if (wasVisible !== visible) {
		setWasVisible(visible);
		setLeaving(!visible);
	}

	const [spoken, setSpoken] = React.useState("");
	const toneLabel = labels?.[tone] ?? DEFAULT_LABELS[tone];

	const rootRef = React.useRef<HTMLDivElement>(null);
	const setRoot = useMergedRef(rootRef, ref);
	const textRef = React.useRef<HTMLDivElement>(null);
	const statusRef = React.useRef<HTMLSpanElement>(null);
	const cameFrom = React.useRef<HTMLElement | null>(null);

	React.useEffect(() => {
		if (!visible) return;
		// A status region is only read when its text changes after it was in the page.
		setSpoken(`${toneLabel}: ${announcement ?? textRef.current?.textContent ?? ""}`);
		const timer = setTimeout(() => setSpoken(""), ANNOUNCEMENT_MS);
		return () => {
			clearTimeout(timer);
			setSpoken("");
		};
	}, [visible, toneLabel, announcement]);

	React.useEffect(() => {
		const root = rootRef.current;
		if (!leaving || !root) return;
		// The bar takes its buttons along, so give focus back before they go.
		if (root.contains(document.activeElement)) {
			for (const element of [cameFrom.current, statusRef.current]) {
				element?.focus({ preventScroll: true });
				// An element that is gone, hidden or disabled does not take focus.
				if (element && document.activeElement === element) break;
			}
		}
		const timer = setTimeout(() => setLeaving(false), transitionTime(root));
		return () => clearTimeout(timer);
	}, [leaving]);

	React.useEffect(() => {
		const root = rootRef.current;
		if (!sticky || !root) return;
		const scroller = findScroller(root);
		const observer = new ResizeObserver(() => {
			bars.set(root, { scroller, side, height: root.getBoundingClientRect().height });
			publishHeight(scroller, side);
		});
		observer.observe(root);
		return () => {
			observer.disconnect();
			bars.delete(root);
			publishHeight(scroller, side);
		};
	}, [side, sticky]);

	return (
		<div
			{...props}
			ref={setRoot}
			data-state={visible ? "open" : "closed"}
			data-side={side}
			data-tone={tone}
			className={cn(noticeBarVariants({ side, sticky }), className)}
			onFocusCapture={(event) => {
				onFocusCapture?.(event);
				const from = event.relatedTarget;
				if (from instanceof HTMLElement && !event.currentTarget.contains(from)) cameFrom.current = from;
			}}
		>
			{/* Always there, or the first announcement is lost. Focusable as a last resort, so that Tab goes on from here. */}
			<span ref={statusRef} role="status" tabIndex={-1} className="sr-only">
				{spoken}
			</span>
			<div className="min-h-0 overflow-hidden" aria-hidden={leaving || undefined}>
				{visible || leaving ? (
					<NoticeBarContent
						tone={tone}
						side={side}
						toneLabel={toneLabel}
						icon={icon}
						action={action}
						closable={closable}
						closeLabel={closeLabel}
						textRef={textRef}
						leaving={leaving}
						aria-label={ariaLabel}
						onCloseClick={() => {
							setClosedTone(tone);
							onClose?.();
						}}
					>
						{children}
					</NoticeBarContent>
				) : null}
			</div>
		</div>
	);
}

export { NoticeBar };
