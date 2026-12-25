/**
 * Streaming-safe markdown pre-processor. While an answer streams in, its last
 * line often ends inside `**bold`, a link, a code fence or a tag. This adds the
 * missing closers so the parser doesn't show the half-written marker as text.
 *
 * Two rules keep finished text intact:
 *   - Only the last block is looked at. A marker left open in an earlier
 *     paragraph is plain text, and nothing at the end can close it.
 *   - Only what CommonMark would accept as an opener counts, so `2 * 3`,
 *     list bullets and anything inside code are left alone.
 *
 * Pure function: no I/O, no React, no plugins. The tests are a truth table.
 */

/** Tags the `Markdown` component turns into cards. */
const SLOT_TAG = /^<(?:tool-call|sources)(?=[\s/]|$)/i;

/** An emphasis marker or a `[` that is still open. */
interface Opener {
	char: string;
	count: number;
}

/**
 * Pre-process raw markdown for the streaming-safe renderer.
 * @param input - Raw markdown string, possibly mid-stream.
 * @returns Input with a closer added for each token that is open at the end.
 *   An unfinished `<tool-call>` or `<sources>` tag is cut off instead, because
 *   half of its JSON is of no use to the reader.
 */
export function closeUnterminated(input: string): string {
	const { view, closer } = maskFences(input);
	if (closer !== null) return input + closer;

	// A comment that starts a line runs over blank lines until its `-->`.
	if (/^[ \t]*<!--/m.test(view.slice(view.lastIndexOf("-->") + 1))) return `${input}-->`;

	const end = view.trimEnd().length;
	// After a blank line the last block is over.
	if (view.slice(end).split("\n").length > 2) return input;

	const { suffix, cut } = scanBlock(view.slice(0, end), lastBlockStart(view, end));
	if (cut === null && suffix === "") return input;
	// Before trailing spaces: a closer has to touch the word it follows.
	const text = input.slice(0, cut ?? end);
	const body = text.trimEnd();
	return body + suffix + text.slice(body.length) + (cut === null ? input.slice(end) : "");
}

/**
 * Blank out fenced code, keeping length and line breaks, so that nothing in it
 * is taken for markdown.
 * @param input - Raw markdown.
 * @returns The masked text, and the line that closes the last fence when it is
 *   still open.
 */
function maskFences(input: string): { view: string; closer: string | null } {
	let open: { char: string; length: number; prefix: string } | null = null;
	const lines: string[] = [];
	for (const line of input.split("\n")) {
		// A quote ends at the first line without `>`, and its fence with it.
		if (open?.prefix.includes(">") && !/^[ \t]*>/.test(line)) open = null;
		if (open) {
			const run = /^[ \t>]*(`{3,}|~{3,})\s*$/.exec(line)?.[1];
			if (run?.startsWith(open.char) && run.length >= open.length) open = null;
			lines.push(" ".repeat(line.length));
			continue;
		}
		const match = /^((?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*)(`{3,}(?=[^`]*$)|~{3,})/.exec(line);
		const [, prefix, run] = match ?? [];
		if (prefix === undefined || run === undefined) {
			lines.push(line);
			continue;
		}
		// The closer goes in the same quote or list item, without a second bullet.
		open = { char: run.charAt(0), length: run.length, prefix: prefix.replace(/[^>\s]/g, " ") };
		lines.push(" ".repeat(line.length));
	}
	return { view: lines.join("\n"), closer: open === null ? null : closingLine(open) };
}

/**
 * Write the line that closes a fence.
 * @param fence - The open fence.
 * @returns The closing line, with the line breaks around it.
 */
function closingLine(fence: { char: string; length: number; prefix: string }): string {
	return `\n${fence.prefix}${fence.char.repeat(fence.length)}\n`;
}

/**
 * Find where the last block starts. List items, headings and table rows are
 * blocks of their own: emphasis never runs from one to the next.
 * @param view - Markdown with code fences masked.
 * @param end - Where the text ends, without trailing whitespace.
 * @returns The index of the first character of the block.
 */
function lastBlockStart(view: string, end: number): number {
	let start = end;
	while (start > 0) {
		const lineStart = view.lastIndexOf("\n", start - 1) + 1;
		const line = view.slice(lineStart, start);
		if (/^[ \t>]*\r?$/.test(line)) break;
		const heading = /^[ \t>]*#{1,6}[ \t]/.test(line);
		if (heading && start !== end) break;
		if (heading || /^[ \t>]*(?:[-*+][ \t]|\d{1,9}[.)][ \t]|\|)/.test(line)) return lineStart;
		if (lineStart === 0) return 0;
		start = lineStart - 1;
	}
	return Math.min(start + 1, end);
}

/**
 * Walk one block and work out what is open at its end.
 * @param view - Markdown up to its last visible character, with fences masked.
 * @param start - Where the block starts.
 * @returns The closers to add, and where to cut the text off, if anywhere.
 */
function scanBlock(view: string, start: number): { suffix: string; cut: number | null } {
	const end = view.length;
	const stack: Opener[] = [];
	// Two open markers of the same kind, as in "*10 and *20", are footnote stars
	// and not emphasis in emphasis.
	const plain = new Set<string>();
	let tagsDone = false;
	let i = start;

	while (i < end) {
		const char = view.charAt(i);

		if (char === "\\") {
			i += 2;
		} else if (char === "`") {
			const count = runLength(view, i);
			const close = findRun(view, i + count, count);
			if (close >= 0) {
				i = close + count;
			} else if (i + count === end || /\s/.test(view.charAt(i + count))) {
				i += count;
			} else {
				// Part of the closing run may be there already.
				const have = view.slice(i + count).match(/`+$/)?.[0].length ?? 0;
				return { suffix: "`".repeat(Math.max(count - have, 0)) + closers(stack), cut: null };
			}
		} else if (view.startsWith("<!--", i)) {
			const close = view.indexOf("-->", i + 2);
			if (close < 0) return { suffix: `-->${closers(stack)}`, cut: null };
			i = close + 3;
		} else if (char === "<" && !tagsDone && /^<\/?[a-zA-Z]/.test(view.slice(i, i + 3))) {
			const tag = readTag(view, i);
			if (tag.end !== null) {
				i = tag.end;
			} else if (tag.missing === null) {
				i++;
			} else if (SLOT_TAG.test(view.slice(i, i + 12))) {
				return { suffix: closers(stack), cut: i };
			} else if (looksLikeTag(view.slice(i))) {
				return { suffix: tag.missing + closers(stack), cut: null };
			} else {
				tagsDone = true;
				i++;
			}
		} else if (char === "h" && /^https?:\/\//.test(view.slice(i, i + 8))) {
			// Underscores in a bare address, as in ?cmd=_a, are part of it.
			while (i < end && !/[\s<>*)\]]/.test(view.charAt(i))) i++;
			while (view.charAt(i - 1) === "_") i--;
		} else if (char === "[") {
			stack.push({ char, count: 1 });
			i++;
		} else if (char === "]") {
			const opener = lastIndexOfKind(stack, "[");
			i++;
			if (opener < 0) continue;
			stack.length = opener;
			if (view.charAt(i) !== "(") continue;
			const address = readAddress(view, i);
			if (address.open) return { suffix: `)${closers(stack)}`, cut: null };
			i = address.end;
		} else if (char === "*" || char === "_" || char === "~") {
			const count = runLength(view, i);
			// GFM strikes text through with two tildes. One is mostly "about".
			if (char !== "~" || count === 2) readEmphasis(view, i, count, stack, plain);
			i += count;
		} else {
			i++;
		}
	}
	return { suffix: closers(stack), cut: null };
}

/**
 * Take one run of `*`, `_` or `~~`: close what it closes, open what it opens.
 * @param view - The text.
 * @param at - Where the run starts.
 * @param count - Length of the run.
 * @param stack - Open markers. Changed in place.
 * @param plain - Kinds of marker that turned out to be plain text. Changed in place.
 */
function readEmphasis(view: string, at: number, count: number, stack: Opener[], plain: Set<string>): void {
	const char = view.charAt(at);
	const before = view.charAt(at - 1);
	const after = view.charAt(at + count);
	// The flanking rules of CommonMark.
	const left = !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before));
	const right = !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after));
	const canOpen = left && (char !== "_" || !right || isPunctuation(before));
	const canClose = right && (char !== "_" || !left || isPunctuation(after));

	let rest = count;
	while (canClose && rest > 0) {
		const index = lastIndexOfKind(stack, char);
		const opener = stack[index];
		if (!opener) break;
		const used = Math.min(rest, opener.count);
		rest -= used;
		opener.count -= used;
		stack.length = opener.count === 0 ? index : index + 1;
	}
	if (!canOpen || rest === 0) return;
	// These could open, but mostly it's maths like 2*3, a pattern like data-*-id, or (*).
	if (/[a-z0-9]/i.test(before) && /[a-z0-9]/i.test(after)) return;
	if (/[)\]},.;:!?]/.test(after) || (!isSpace(before) && isPunctuation(after))) return;
	const kind = char.repeat(rest);
	if (plain.has(kind)) return;
	const twin = stack.findIndex((entry) => entry.char === char && entry.count === rest);
	if (twin >= 0) {
		plain.add(kind);
		stack.splice(twin, 1);
	} else {
		stack.push({ char, count: rest });
	}
}

/**
 * Closers for everything still open, innermost first.
 * @param stack - Open markers, outermost first.
 * @returns The text to add.
 */
function closers(stack: readonly Opener[]): string {
	const bracket = lastIndexOfKind(stack, "[");
	return stack
		.map((entry, index) => {
			if (entry.char !== "[") return entry.char.repeat(entry.count);
			return index === bracket ? "]" : "";
		})
		.reverse()
		.join("");
}

/**
 * Find the innermost open marker of one kind.
 * @param stack - Open markers, outermost first.
 * @param char - The marker.
 * @returns Its index, or -1.
 */
function lastIndexOfKind(stack: readonly Opener[], char: string): number {
	for (let i = stack.length - 1; i >= 0; i--) {
		if (stack[i]?.char === char) return i;
	}
	return -1;
}

/**
 * Read an HTML tag, where a `>` in a quoted value doesn't end it.
 * @param view - The text.
 * @param at - Where the `<` is.
 * @returns Where the tag ends. Without an end, `missing` is what would close
 *   it, or null when another `<` shows that it isn't a tag.
 */
function readTag(view: string, at: number): { end: number | null; missing: string | null } {
	for (let i = at + 1; i < view.length; i++) {
		const char = view.charAt(i);
		if (char === ">") return { end: i + 1, missing: null };
		if (char === "<") return { end: null, missing: null };
		// Only a value is quoted. Anywhere else it is an apostrophe.
		if ((char === '"' || char === "'") && view.charAt(i - 1) === "=") {
			const close = view.indexOf(char, i + 1);
			if (close < 0) return { end: null, missing: `${char}>` };
			i = close;
		}
	}
	return { end: null, missing: ">" };
}

/**
 * Tell a tag that is being written from a less-than sign, as in "if a <b then".
 * @param rest - The text from the `<` to the end.
 * @returns True when it is worth closing.
 */
function looksLikeTag(rest: string): boolean {
	return rest.includes("=") || !/\s/.test(rest.replace(/\s*\/$/, ""));
}

/**
 * Read the `(address "title")` part of a link.
 * @param view - The text.
 * @param at - Where the `(` is.
 * @returns Where to go on, and whether the address is still being written.
 */
function readAddress(view: string, at: number): { end: number; open: boolean } {
	let depth = 0;
	for (let i = at; i < view.length; i++) {
		const char = view.charAt(i);
		if (char === "(") depth++;
		else if (char === ")" && --depth === 0) return { end: i + 1, open: false };
		// An address has no spaces, except before a title.
		else if (/\s/.test(char) && !/["'(]/.test(view.charAt(i + 1))) return { end: i, open: false };
	}
	return { end: view.length, open: true };
}

/**
 * Length of a run of one character.
 * @param text - The text.
 * @param at - Where the run starts.
 * @returns How many times the character repeats.
 */
function runLength(text: string, at: number): number {
	let end = at + 1;
	while (end < text.length && text.charAt(end) === text.charAt(at)) end++;
	return end - at;
}

/**
 * Find the backticks that close a code span: a run of exactly the same length.
 * @param text - The text.
 * @param from - Where to start looking.
 * @param count - Length of the run.
 * @returns Where the run starts, or -1.
 */
function findRun(text: string, from: number, count: number): number {
	let at = text.indexOf("`", from);
	while (at >= 0) {
		const length = runLength(text, at);
		if (length === count) return at;
		at = text.indexOf("`", at + length);
	}
	return -1;
}

/**
 * Whether a character is whitespace. The start and end of the text count too.
 * @param char - One character, or an empty string.
 * @returns True for whitespace.
 */
function isSpace(char: string): boolean {
	return char === "" || /\s/.test(char);
}

/**
 * Whether a character is punctuation, by the definition of CommonMark.
 * @param char - One character, or an empty string.
 * @returns True for punctuation and symbols.
 */
function isPunctuation(char: string): boolean {
	return /[\p{P}\p{S}]/u.test(char);
}
