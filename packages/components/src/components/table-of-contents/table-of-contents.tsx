"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** One heading listed in a {@link TableOfContents}. */
export interface TableOfContentsItem {
	/** `id` of the heading in the page. */
	id: string;
	/** Text of the link. */
	title: string;
	/** Heading level, 1 to 6. Deeper levels nest under shallower ones. */
	level: number;
}

/** Props for {@link TableOfContents}. */
export interface TableOfContentsProps extends React.HTMLAttributes<HTMLElement> {
	/** Headings to list. Leave out to find them inside `container`. */
	items?: TableOfContentsItem[];
	/** Element whose headings are listed when `items` is not given. */
	container?: React.RefObject<HTMLElement | null>;
	/** CSS selector for the headings to find in `container`. */
	selector?: string;
	/** Element that scrolls the content, when it isn't the window. */
	scrollContainer?: React.RefObject<HTMLElement | null>;
	/** Pixels from the top at which a section becomes current. Match a sticky header's height. */
	offset?: number;
	/** Visible title, which also names the navigation landmark. */
	label?: string;
	/** Called with the id of the section that becomes current. */
	onActiveChange?: (id: string) => void;
	/** Ref to the `nav` element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
}

/** An item with the items nested under it. */
interface TocNode extends TableOfContentsItem {
	children: TocNode[];
}

const DEFAULT_SELECTOR = "h2, h3";

/**
 * Nest a flat heading list by level. A skipped level nests one step only.
 * @param items - Headings in document order.
 * @returns The top-level nodes.
 */
function buildTree(items: TableOfContentsItem[]): TocNode[] {
	const roots: TocNode[] = [];
	const path: TocNode[] = [];
	for (const item of items) {
		const node: TocNode = { ...item, children: [] };
		let parent = path.at(-1);
		while (parent && parent.level >= item.level) {
			path.pop();
			parent = path.at(-1);
		}
		(parent?.children ?? roots).push(node);
		path.push(node);
	}
	return roots;
}

/**
 * Turn heading text into an id.
 * @param text - Heading text.
 * @returns A lowercase, hyphenated id that keeps letters of any script.
 */
function slugify(text: string) {
	return (
		text
			.toLowerCase()
			.trim()
			.replace(/[^\p{L}\p{N}]+/gu, "-")
			.replace(/^-+|-+$/g, "") || "section"
	);
}

/**
 * Read the headings in an element, giving an id to those that lack one.
 * @param root - Element to search.
 * @param selector - CSS selector for the headings.
 * @returns One item per heading.
 */
function collectHeadings(root: HTMLElement, selector: string): TableOfContentsItem[] {
	return Array.from(root.querySelectorAll<HTMLElement>(selector), (heading) => {
		const title = heading.textContent.trim();
		if (!heading.id) {
			const base = slugify(title);
			let id = base;
			for (let n = 2; document.getElementById(id); n++) id = `${base}-${n}`;
			heading.id = id;
		}
		const level = Number(
			heading.getAttribute("aria-level") ?? /^H([1-6])$/.exec(heading.tagName)?.[1] ?? 2,
		);
		return { id: heading.id, title, level };
	});
}

/**
 * Compare two heading lists.
 * @param a - First list.
 * @param b - Second list.
 * @returns True when they would render the same.
 */
function sameItems(a: TableOfContentsItem[], b: TableOfContentsItem[]) {
	return (
		a.length === b.length &&
		a.every((item, i) => {
			const other = b[i];
			return item.id === other?.id && item.title === other.title && item.level === other.level;
		})
	);
}

/**
 * Find the section being read: the last heading at or above the line, the
 * last one at the end of the content, or the first one before any is reached.
 * @param items - Headings in document order.
 * @param scroller - Scrolling element, or null for the window.
 * @param offset - Distance of the line from the top.
 * @returns The current heading's id, if any heading is in the page.
 */
function findActive(items: TableOfContentsItem[], scroller: HTMLElement | null, offset: number) {
	const present = items.flatMap((item) => {
		const element = document.getElementById(item.id);
		return element ? [{ id: item.id, element }] : [];
	});
	const box = scroller ?? document.documentElement;
	const scrolled = scroller ? scroller.scrollTop : window.scrollY;
	const atEnd = scrolled > 0 && scrolled + box.clientHeight >= box.scrollHeight - 1;
	if (atEnd) return present[present.length - 1]?.id;
	const line = (scroller ? scroller.getBoundingClientRect().top : 0) + offset + 1;
	const passed = present.filter(({ element }) => element.getBoundingClientRect().top <= line);
	return (passed[passed.length - 1] ?? present[0])?.id;
}

/**
 * Links to the sections of a page, marking the one being read.
 *
 * Pass `items`, or pass a `container` and its headings are found for you, and
 * read again when the content changes. A found heading without an id gets one.
 * @returns A navigation landmark, or `null` when there are no headings.
 */
function TableOfContents({
	items,
	container,
	selector = DEFAULT_SELECTOR,
	scrollContainer,
	offset = 96,
	label = "On this page",
	onActiveChange,
	className,
	...props
}: TableOfContentsProps) {
	const labelId = React.useId();
	const [found, setFound] = React.useState<TableOfContentsItem[]>([]);
	const [activeId, setActiveId] = React.useState<string>();
	const onActiveChangeRef = React.useRef(onActiveChange);
	const list = items ?? found;

	React.useEffect(() => {
		onActiveChangeRef.current = onActiveChange;
	});

	const hasItems = items !== undefined;
	React.useEffect(() => {
		const root = container?.current;
		if (hasItems || !root) return;
		const update = () => {
			const next = collectHeadings(root, selector);
			setFound((current) => (sameItems(current, next) ? current : next));
		};
		update();
		const observer = new MutationObserver(update);
		observer.observe(root, { childList: true, subtree: true, characterData: true });
		return () => observer.disconnect();
	}, [hasItems, container, selector]);

	React.useEffect(() => {
		let frame = 0;
		const update = () => {
			frame = 0;
			setActiveId(findActive(list, scrollContainer?.current ?? null, offset));
		};
		const schedule = () => {
			if (frame === 0) frame = requestAnimationFrame(update);
		};
		update();
		const source = scrollContainer?.current ?? window;
		source.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		return () => {
			cancelAnimationFrame(frame);
			source.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
		};
	}, [list, scrollContainer, offset]);

	React.useEffect(() => {
		if (activeId !== undefined) onActiveChangeRef.current?.(activeId);
	}, [activeId]);

	if (list.length === 0) return null;

	return (
		<nav aria-labelledby={labelId} {...props} className={cn("text-sm", className)}>
			<p id={labelId} className="mb-[var(--space-2,0.5rem)] font-medium text-foreground">
				{label}
			</p>
			<TocList nodes={buildTree(list)} activeId={activeId} />
		</nav>
	);
}

/**
 * One level of links, with deeper levels nested inside their parent.
 * @param props - Nodes of this level and the current section's id.
 * @returns A list.
 */
function TocList({
	nodes,
	activeId,
	nested = false,
}: {
	nodes: TocNode[];
	activeId?: string;
	nested?: boolean;
}) {
	return (
		<ul className={nested ? "ps-[var(--space-3,0.75rem)]" : "border-s border-border"}>
			{nodes.map((node) => (
				<li key={node.id}>
					<a
						href={`#${encodeURIComponent(node.id)}`}
						aria-current={node.id === activeId ? "location" : undefined}
						className={cn(
							"-ms-px flex min-h-7 items-center rounded-sm border-s-2 border-transparent px-[var(--space-3,0.75rem)] py-1 text-muted-foreground",
							"transition-all duration-[var(--duration-normal,200ms)] ease-out motion-reduce:transition-none hover:text-foreground",
							"focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
							"aria-[current]:border-primary aria-[current]:font-medium aria-[current]:text-foreground",
						)}
					>
						{node.title}
					</a>
					{node.children.length > 0 && <TocList nodes={node.children} activeId={activeId} nested />}
				</li>
			))}
		</ul>
	);
}

export { TableOfContents };
