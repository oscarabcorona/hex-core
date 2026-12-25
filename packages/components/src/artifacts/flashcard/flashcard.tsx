"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Elements that take focus when clicked. */
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]";

/**
 * Flashcard — front/back card with a 3D flip animation. Click, Enter, or
 * Space to flip. Pure CSS 3D transform, no animation peer required.
 *
 * The flip control is a real button that sits behind the faces, so a face may
 * hold its own buttons and links. Clicking one also flips the card unless its
 * handler stops propagation.
 *
 * Headless on content: pass any ReactNode for `front` and `back`. Pair
 * with Deck (artifacts/deck) for shuffle / next / prev / progress, or
 * with SpacedRepetition (artifacts/spaced-repetition) for confidence
 * rating after each reveal.
 *
 * @example
 * <Flashcard
 *   front={<>What is the capital of France?</>}
 *   back={<>Paris</>}
 * />
 *
 * <Flashcard
 *   flipped={isFlipped}
 *   onFlipChange={setFlipped}
 *   front={term}
 *   back={definition}
 * />
 */
export interface FlashcardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Content of the front face. */
	front: React.ReactNode;
	/** Content of the back face. */
	back: React.ReactNode;
	/** Uncontrolled initial flipped state. Default false. */
	defaultFlipped?: boolean;
	/** Controlled flipped state. */
	flipped?: boolean;
	/** Fired with the new flipped value when the user toggles. */
	onFlipChange?: (flipped: boolean) => void;
	/** Pixel width. Default 360. */
	width?: number;
	/** Pixel height. Default 240. */
	height?: number;
	/** Flip animation duration in ms. Default 500. Set to 0 to disable the animation entirely. */
	flipDurationMs?: number;
}

function Flashcard({
	front,
	back,
	defaultFlipped = false,
	flipped: flippedProp,
	onFlipChange,
	width = 360,
	height = 240,
	flipDurationMs = 500,
	className,
	style,
	onClick,
	"aria-label": ariaLabel,
	...rest
}: FlashcardProps) {
	const [internalFlipped, setInternalFlipped] = React.useState(defaultFlipped);
	const isControlled = flippedProp !== undefined;
	const flipped = isControlled ? flippedProp : internalFlipped;

	const id = React.useId();
	const buttonRef = React.useRef<HTMLButtonElement>(null);
	const frontRef = React.useRef<HTMLDivElement>(null);
	const backRef = React.useRef<HTMLDivElement>(null);
	const shownRef = React.useRef(flipped);
	const [announcement, setAnnouncement] = React.useState("");

	const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
		// The faces cover the button, so a click on one would leave focus outside
		// the card and Space would scroll the page.
		const target = e.target instanceof Element ? e.target.closest(FOCUSABLE) : null;
		if (!target || target === frontRef.current || target === backRef.current || target.contains(e.currentTarget)) {
			buttonRef.current?.focus({ preventScroll: true });
		}
		onClick?.(e);
		const next = !flipped;
		if (!isControlled) setInternalFlipped(next);
		onFlipChange?.(next);
	};

	React.useEffect(() => {
		const shown = flipped ? backRef.current : frontRef.current;
		const hidden = flipped ? frontRef.current : backRef.current;
		// Focus inside a face that turns away would be lost.
		if (hidden?.contains(document.activeElement)) buttonRef.current?.focus();
		// Set on the element because React 18 does not know the `inert` prop.
		hidden?.setAttribute("inert", "");
		shown?.removeAttribute("inert");
		// A face long enough to scroll needs focus to scroll from the keyboard.
		hidden?.removeAttribute("tabindex");
		if (shown && shown.scrollHeight > shown.clientHeight) shown.setAttribute("tabindex", "0");
		else shown?.removeAttribute("tabindex");
		if (shownRef.current !== flipped) {
			shownRef.current = flipped;
			setAnnouncement(shown?.textContent ?? "");
		}
	}, [flipped, front, back]);

	const faceClass =
		"absolute inset-0 flex items-center justify-center overflow-y-auto rounded-lg border bg-card p-4 text-center text-card-foreground shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
	// "safe" keeps the first lines of a long text reachable. Browsers without
	// it drop the value and use the class.
	const faceStyle: React.CSSProperties = {
		alignItems: "safe center",
		backfaceVisibility: "hidden",
		WebkitBackfaceVisibility: "hidden",
	};

	return (
		<div
			{...rest}
			data-hex-flashcard
			data-flipped={flipped}
			onClick={handleClick}
			className={cn(
				"relative inline-block cursor-pointer select-none transition-all duration-[var(--duration-normal,200ms)] ease-out active:scale-[0.98]",
				className,
			)}
			style={{
				width,
				height,
				maxWidth: "100%",
				perspective: 1000,
				...style,
			}}
		>
			{/* Clicks bubble to the root, which does the flip. */}
			<button
				ref={buttonRef}
				type="button"
				data-hex-flashcard-button
				aria-label={ariaLabel}
				aria-labelledby={ariaLabel ? undefined : `${id}-${flipped ? "back" : "front"}`}
				aria-describedby={`${id}-hint`}
				className="absolute inset-0 rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
			/>
			<span id={`${id}-hint`} hidden>
				{flipped ? "Shows the front of the card" : "Shows the back of the card"}
			</span>
			<div
				data-hex-flashcard-inner
				className="relative h-full w-full transition-transform motion-reduce:transition-none"
				style={{
					transformStyle: "preserve-3d",
					transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
					transitionDuration: `${flipDurationMs}ms`,
				}}
			>
				<div
					data-hex-flashcard-face
					data-side="front"
					ref={frontRef}
					id={`${id}-front`}
					aria-hidden={flipped || undefined}
					className={faceClass}
					style={faceStyle}
				>
					{front}
				</div>
				<div
					data-hex-flashcard-face
					data-side="back"
					ref={backRef}
					id={`${id}-back`}
					aria-hidden={!flipped || undefined}
					className={faceClass}
					style={{ ...faceStyle, transform: "rotateY(180deg)" }}
				>
					{back}
				</div>
			</div>
			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

export { Flashcard };
