import { visit } from "unist-util-visit";

/**
 * The part of a markdown tree node used here. Written out instead of imported
 * from "mdast": those types aren't installed in an app that copies this file.
 */
interface MarkdownNode {
	type: string;
	value?: string;
	children?: MarkdownNode[];
	data?: { hProperties?: Record<string, unknown> };
}

const SUPPORTED = new Set(["think"]);

/**
 * Tag blockquotes that start with `[!think]` as admonitions of type
 * `think`. Strips the marker text from the rendered content and writes
 * the type onto `node.data.hProperties` so the rehype pass surfaces it
 * as a `data-admonition` attribute on the `<blockquote>` element. Slot
 * renderers in the React layer then route that attribute to
 * `<Reasoning>`.
 *
 * Pure transform; no I/O. Operates on the mdast tree before
 * `remark-rehype` produces hast.
 *
 * Only ships `[!think]` in Phase 2. Other admonitions
 * (`[!warn]`/`[!info]`/`[!error]`) can be added by extending the
 * `SUPPORTED` set without touching slot wiring.
 *
 * @returns A unified plugin transformer.
 */
export function remarkAdmonitions() {
	return (tree: MarkdownNode) => {
		visit(tree, (node) => {
			if (node.type !== "blockquote") return;
			const text = leadingText(node);
			const match = /^\[!([a-z]+)\]\s*\n?/.exec(text?.value ?? "");
			if (!text || !match?.[1] || !SUPPORTED.has(match[1])) return;
			text.value = text.value?.slice(match[0].length);
			node.data = {
				...node.data,
				hProperties: { ...node.data?.hProperties, dataAdmonition: match[1] },
			};
		});
	};
}

/**
 * Find the text that a blockquote starts with.
 *
 * @param quote - The blockquote node to inspect.
 * @returns The first text node of its first paragraph, if it has one.
 */
function leadingText(quote: MarkdownNode): MarkdownNode | undefined {
	const paragraph = quote.children?.[0];
	const text = paragraph?.type === "paragraph" ? paragraph.children?.[0] : undefined;
	return text?.type === "text" ? text : undefined;
}
