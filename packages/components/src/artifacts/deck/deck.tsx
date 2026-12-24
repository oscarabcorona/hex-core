"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Flashcard } from "../flashcard/flashcard.js";

/**
 * Deck — a paged sequence of flashcards with optional shuffle, prev/next
 * navigation, a progress bar, and a slot for per-card SRS rating.
 * Composes [Flashcard] internally; consumers don't render Flashcard
 * themselves when they're inside a Deck.
 *
 * @example
 * <Deck
 *   cards={[
 *     { id: "1", front: "Term 1", back: "Definition 1" },
 *     { id: "2", front: "Term 2", back: "Definition 2" },
 *   ]}
 *   shuffle
 *   ratingSlot={(card) => (
 *     <SpacedRepetition cardId={card.id} onRate={(rating) => save(rating, card.id)} />
 *   )}
 * />
 */
export type DeckCard = {
	id: string;
	front: React.ReactNode;
	back: React.ReactNode;
};

export interface DeckProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Cards in order. */
	cards: DeckCard[];
	/** Initial shuffle. Default false (preserves order). */
	shuffle?: boolean;
	/** Optional render slot below the card; passed the current card. Useful for SpacedRepetition. */
	ratingSlot?: (card: DeckCard) => React.ReactNode;
	/** Fired whenever the active card changes (after prev / next). */
	onCardChange?: (index: number, card: DeckCard) => void;
	/** Pixel width of the inner Flashcard. Default 360. */
	cardWidth?: number;
	/** Pixel height of the inner Flashcard. Default 240. */
	cardHeight?: number;
}

/**
 * Fisher-Yates over the positions 0..length-1. Consumers who need the same
 * order every time shuffle their own array and leave `shuffle` off.
 */
function shuffledPositions(length: number): number[] {
	const out = Array.from({ length }, (_, i) => i);
	for (let i = length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const a = out[i];
		const b = out[j];
		if (a === undefined || b === undefined) continue;
		out[i] = b;
		out[j] = a;
	}
	return out;
}

function Deck({
	cards,
	shuffle = false,
	ratingSlot,
	onCardChange,
	cardWidth = 360,
	cardHeight = 240,
	className,
	...rest
}: DeckProps) {
	// Keyed on the card ids, not on the array: an inline `cards` array is new on
	// every parent render and must not send the user back to the first card.
	const deckKey = JSON.stringify([shuffle, cards.map((c) => c.id)]);
	const [activeKey, setActiveKey] = React.useState(deckKey);
	const [positions, setPositions] = React.useState<number[] | null>(null);
	const [index, setIndex] = React.useState(0);
	const [flipped, setFlipped] = React.useState(false);

	if (activeKey !== deckKey) {
		setActiveKey(deckKey);
		setPositions(null);
		setIndex(0);
		setFlipped(false);
	}

	// Shuffle after mount. A random order during render would differ between
	// the server and the browser.
	const cardCount = cards.length;
	React.useEffect(() => {
		if (shuffle) setPositions(shuffledPositions(cardCount));
	}, [deckKey, shuffle, cardCount]);

	const order = positions ? positions.flatMap((p) => cards[p] ?? []) : cards;
	const total = order.length;
	const currentCard = order[index];

	const goTo = (next: number) => {
		const card = order[next];
		if (!card) return;
		setIndex(next);
		setFlipped(false);
		onCardChange?.(next, card);
	};

	if (total === 0) {
		return (
			<div
				{...rest}
				data-hex-deck
				data-empty="true"
				className={cn("rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground", className)}
			>
				No cards in this deck.
			</div>
		);
	}

	const progressPercent = total > 0 ? ((index + 1) / total) * 100 : 0;

	return (
		<div
			{...rest}
			data-hex-deck
			data-index={index}
			data-total={total}
			className={cn("inline-flex max-w-full flex-col items-center gap-4", className)}
		>
			{currentCard ? (
				<Flashcard
					key={currentCard.id}
					front={currentCard.front}
					back={currentCard.back}
					flipped={flipped}
					onFlipChange={setFlipped}
					width={cardWidth}
					height={cardHeight}
				/>
			) : null}
			<div data-hex-deck-controls className="flex w-full items-center gap-3" style={{ width: cardWidth, maxWidth: "100%" }}>
				<button
					type="button"
					data-hex-deck-prev
					// Not `disabled`: that drops keyboard focus when the first card is reached.
					aria-disabled={index === 0}
					onClick={() => goTo(index - 1)}
					aria-label={`Previous card. Currently ${index + 1} of ${total}.`}
					className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium transition-all duration-[var(--duration-normal,200ms)] ease-out active:scale-[0.98] hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
				>
					Previous
				</button>
				<div data-hex-deck-progress className="flex-1" aria-hidden="true">
					<div className="h-1.5 overflow-hidden rounded-full bg-muted">
						<div
							className="h-full bg-primary transition-all"
							style={{ width: `${progressPercent}%` }}
						/>
					</div>
					<div className="mt-1 text-center text-xs text-muted-foreground">
						{index + 1} / {total}
					</div>
				</div>
				<button
					type="button"
					data-hex-deck-next
					aria-disabled={index >= total - 1}
					onClick={() => goTo(index + 1)}
					aria-label={`Next card. Currently ${index + 1} of ${total}.`}
					className="inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium transition-all duration-[var(--duration-normal,200ms)] ease-out active:scale-[0.98] hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-50 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
				>
					Next
				</button>
			</div>
			{ratingSlot && currentCard ? (
				<div data-hex-deck-rating-slot className="w-full" style={{ width: cardWidth, maxWidth: "100%" }}>
					{ratingSlot(currentCard)}
				</div>
			) : null}
		</div>
	);
}

export { Deck };
