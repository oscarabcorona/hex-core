/** The part of an HTML tree node that the plugins here read or change. */
interface HtmlNode {
	type: string;
	tagName?: string;
	/** Text of a `text` or `raw` node. */
	value?: string;
	properties?: Record<string, unknown>;
	children?: HtmlNode[];
}

/** A `<tool-call … />` or `<sources … />` tag. A quoted value can hold `>`. */
const SELF_CLOSED = /<(tool-call|sources)(?=[\s/])((?:[^<>"']|"[^"]*"|'[^']*')*)\/>/gi;

/**
 * Give self-closed slot tags a real end tag. HTML ignores the `/` in
 * `<tool-call />`, so the rest of the answer would end up inside the tag.
 * Has to run before `rehype-raw` parses the HTML.
 * @returns A unified plugin transformer.
 */
export function rehypeCloseSlots() {
	const close = (node: HtmlNode) => {
		if (node.type === "raw" && node.value !== undefined) {
			node.value = node.value.replace(SELF_CLOSED, "<$1$2></$1>");
		}
		node.children?.forEach(close);
	};
	return close;
}

/**
 * Take slot tags out of the paragraph around them. They render as cards, and a
 * browser ends a `<p>` at the first block in it, which breaks hydration.
 * Has to run after `rehype-raw`.
 * @returns A unified plugin transformer.
 */
export function rehypeLiftSlots() {
	const lift = (node: HtmlNode) => {
		if (!node.children) return;
		node.children.forEach(lift);
		node.children = node.children.flatMap((child) =>
			child.tagName === "p" && hasSlot(child) ? splitParagraph(child) : [child],
		);
	};
	return lift;
}

/**
 * Whether a node is a slot tag.
 * @param node - The node to check.
 * @returns True for `<tool-call>` and `<sources>`.
 */
function isSlot(node: HtmlNode): boolean {
	return node.tagName === "tool-call" || node.tagName === "sources";
}

/**
 * Whether there is a slot tag anywhere inside a node.
 * @param node - The node to search.
 * @returns True when there is one.
 */
function hasSlot(node: HtmlNode): boolean {
	return node.children?.some((child) => isSlot(child) || hasSlot(child)) ?? false;
}

/**
 * Split a paragraph at its slot tags.
 * @param paragraph - A `<p>` with a slot tag in it.
 * @returns The slot tags, and paragraphs for the text between them.
 */
function splitParagraph(paragraph: HtmlNode): HtmlNode[] {
	const parts: HtmlNode[] = [];
	let text: HtmlNode[] = [];
	const flush = () => {
		if (text.some((node) => node.type !== "text" || node.value?.trim())) {
			const part = { ...paragraph, children: text };
			// A slot deeper down, as in bold text, can't be lifted out of it.
			parts.push(hasSlot(part) ? { ...part, tagName: "div" } : part);
		}
		text = [];
	};
	for (const child of paragraph.children ?? []) {
		if (isSlot(child)) {
			flush();
			parts.push(child);
		} else {
			text.push(child);
		}
	}
	flush();
	return parts;
}
