import { cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Message } from "../message/message.js";

/** One of the two answers of a {@link MessageDiff}. */
export interface MessageDiffSide {
	/** Name of the answer: a model, a run, a version. */
	label: React.ReactNode;
	/** The answer. When both sides are strings, the words that differ are marked. */
	content: React.ReactNode;
	/** Short facts next to the label: latency, score, cost. */
	meta?: React.ReactNode;
	/** Row under the answer, such as a button to prefer it. */
	footer?: React.ReactNode;
}

/** Props of {@link MessageDiff}. */
export interface MessageDiffProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Ref to the root element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** First answer. */
	left: MessageDiffSide;
	/** Second answer. */
	right: MessageDiffSide;
	/** Mark the words that differ when both answers are strings. Defaults to `true`. */
	highlight?: boolean;
	/** Below this breakpoint the answers stack. Defaults to `md`. */
	collapseBelow?: "sm" | "md" | "lg";
}

const messageDiffVariants = cva("grid w-full grid-cols-1 gap-[var(--space-3,0.75rem)]", {
	variants: {
		collapseBelow: { sm: "sm:grid-cols-2", md: "md:grid-cols-2", lg: "lg:grid-cols-2" },
	},
	defaultVariants: { collapseBelow: "md" },
});

/** Text that is on both sides, or on this side only. */
interface Piece {
	text: string;
	unique: boolean;
}

interface Token {
	/** The word, line or punctuation mark. */
	text: string;
	/** White space before it. */
	space: string;
}

const EMOJI = "\\p{Extended_Pictographic}[\\p{M}\\p{Emoji_Modifier}\\u{E0020}-\\u{E007F}]*";
/** Scripts that put no spaces between words. They compare one character at a time. */
const UNSPACED = `[${["Han", "Hiragana", "Katakana", "Thai", "Lao", "Khmer", "Myanmar"].map((name) => `\\p{Script_Extensions=${name}}`).join("")}]`;
/** Letters with their accents and vowel signs. The two joiners hold some Persian and Indic words together. */
const LETTERS = `(?:(?!${UNSPACED})[\\p{L}\\p{M}\\p{N}_\\u200c\\u200d])+`;
// Emoji sequences and flags first, then words, then any other visible character.
const WORDS = new RegExp(
	[
		`${EMOJI}(?:\\u200d${EMOJI})*`,
		"\\p{Regional_Indicator}{2}",
		`${LETTERS}(?:['’.-]${LETTERS})*`,
		"\\S\\p{M}*",
	].join("|"),
	"gu",
);
const LINES = /\S[^\n]*/g;
/** The comparison is quadratic. Past this many steps it compares lines instead of words. */
const MAX_STEPS = 1_000_000;

/**
 * Splits a text into tokens and the white space around them.
 * @returns The tokens, and the white space after the last one.
 */
function tokenize(text: string, pattern: RegExp): { tokens: Token[]; tail: string } {
	const tokens: Token[] = [];
	let end = 0;
	for (const match of text.matchAll(pattern)) {
		tokens.push({ text: match[0], space: text.slice(end, match.index) });
		end = match.index + match[0].length;
	}
	return { tokens, tail: text.slice(end) };
}

/**
 * Marks the tokens of both lists that are not in their longest common subsequence.
 * @returns One flag per token of each list, or null when the lists are too long.
 */
function compare(a: readonly Token[], b: readonly Token[]): { a: boolean[]; b: boolean[] } | null {
	const same = (i: number, j: number) => a[i]?.text === b[j]?.text;
	let start = 0;
	while (start < a.length && start < b.length && same(start, start)) start++;
	let endA = a.length;
	let endB = b.length;
	while (endA > start && endB > start && same(endA - 1, endB - 1)) {
		endA--;
		endB--;
	}
	const rows = endA - start;
	const columns = endB - start;
	if (rows * columns > MAX_STEPS) return null;

	// lengths[i][j]: longest common run of words from a[start + i] and b[start + j] on.
	const width = columns + 1;
	const lengths = new Uint32Array((rows + 1) * width);
	const at = (i: number, j: number) => lengths[i * width + j] ?? 0;
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = columns - 1; j >= 0; j--) {
			lengths[i * width + j] = same(start + i, start + j) ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
		}
	}
	const uniqueA = a.map((_, i) => i >= start && i < endA);
	const uniqueB = b.map((_, j) => j >= start && j < endB);
	let i = 0;
	let j = 0;
	while (i < rows && j < columns) {
		if (same(start + i, start + j)) {
			uniqueA[start + i] = false;
			uniqueB[start + j] = false;
			i++;
			j++;
		} else if (at(i + 1, j) >= at(i, j + 1)) {
			i++;
		} else {
			j++;
		}
	}
	return { a: uniqueA, b: uniqueB };
}

/**
 * Joins tokens back into the original text, as runs of shared and unique text.
 * @returns The runs, which join back into the exact input.
 */
function toPieces(tokens: readonly Token[], tail: string, unique: readonly boolean[]): Piece[] {
	const pieces: Piece[] = [];
	const add = (text: string, isUnique: boolean) => {
		if (text === "") return;
		const last = pieces.at(-1);
		if (last && last.unique === isUnique) last.text += text;
		else pieces.push({ text, unique: isUnique });
	};
	tokens.forEach((token, index) => {
		const isUnique = unique[index] === true;
		// White space between two marked words is marked too, so a run reads as one.
		add(token.space, isUnique && unique[index - 1] === true);
		add(token.text, isUnique);
	});
	add(tail, false);
	return pieces;
}

/**
 * Compares two texts by word, or by line when they are very long.
 * @returns The runs of each side, or null when both ways are too slow.
 */
function diffText(left: string, right: string): { left: Piece[]; right: Piece[] } | null {
	for (const pattern of [WORDS, LINES]) {
		const a = tokenize(left, pattern);
		const b = tokenize(right, pattern);
		const unique = compare(a.tokens, b.tokens);
		if (unique) {
			return { left: toPieces(a.tokens, a.tail, unique.a), right: toPieces(b.tokens, b.tail, unique.b) };
		}
	}
	return null;
}

/**
 * Two answers to the same prompt, side by side, with the words that differ
 * marked. For comparing models, prompts or retries. Renders on the server.
 * @example
 * <MessageDiff
 *   left={{ label: "Before", content: "The plan renews every 12 months." }}
 *   right={{ label: "After", content: "The plan renews every 24 months." }}
 * />
 * @returns Two labeled panels that stack on narrow screens.
 */
function MessageDiff({
	left,
	right,
	highlight = true,
	collapseBelow = "md",
	className,
	ref,
	...props
}: MessageDiffProps) {
	const pieces =
		highlight && typeof left.content === "string" && typeof right.content === "string"
			? diffText(left.content, right.content)
			: null;

	return (
		<div
			ref={ref}
			role="group"
			aria-label="Compare answers"
			className={cn(messageDiffVariants({ collapseBelow }), className)}
			{...props}
		>
			<DiffPanel side={left} pieces={pieces?.left} position="left" />
			<DiffPanel side={right} pieces={pieces?.right} position="right" />
		</div>
	);
}

interface DiffPanelProps {
	side: MessageDiffSide;
	pieces: Piece[] | undefined;
	position: "left" | "right";
}

/**
 * One answer with its label, marks and footer.
 * @returns A figure named by its caption.
 */
function DiffPanel({ side, pieces, position }: DiffPanelProps) {
	const { label, content, meta, footer } = side;
	return (
		<figure
			data-side={position}
			className="m-0 flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card text-card-foreground"
		>
			<figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-foreground/[0.08] bg-muted/30 px-[var(--space-4,1rem)] py-[var(--space-2,0.5rem)] text-xs">
				<span className="font-medium text-foreground">{label}</span>
				{meta ? <span className="tabular-nums text-muted-foreground">{meta}</span> : null}
			</figcaption>
			<Message
				role="assistant"
				className={cn("flex-1", typeof content === "string" && "whitespace-pre-wrap")}
			>
				{pieces
					? pieces.map((piece, index) =>
							piece.unique ? (
								<mark
									key={index}
									className="rounded-[2px] bg-[hsl(var(--chart-4,var(--primary))/0.22)] text-foreground underline decoration-[hsl(var(--chart-4,var(--primary)))] decoration-2 underline-offset-2 [box-decoration-break:clone]"
								>
									{piece.text}
								</mark>
							) : (
								<React.Fragment key={index}>{piece.text}</React.Fragment>
							),
						)
					: content}
			</Message>
			{footer ? (
				<div className="flex flex-wrap items-center gap-2 border-t border-foreground/[0.08] px-[var(--space-3,0.75rem)] py-[var(--space-2,0.5rem)]">
					{footer}
				</div>
			) : null}
		</figure>
	);
}

export { MessageDiff };
