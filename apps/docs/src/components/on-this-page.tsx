"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@hex-core/components/utils";

/** One entry in the right-rail TOC. `id` must match a DOM element on the page. */
export interface TocSection {
	id: string;
	title: string;
}

/** Height of the sticky header plus some air; a section ending above this line is behind the reader. */
const TOP_LINE = 80;

/**
 * The section being read: the first one inside the top 40% of the window, or
 * the last one once the page cannot scroll further.
 * @param sections - The page's sections, in order
 * @returns The section id, or null when none is in view
 */
function sectionInView(sections: readonly TocSection[]): string | null {
	const page = document.documentElement;
	const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2;
	if (atEnd) return sections.at(-1)?.id ?? null;
	const inView = sections.find(({ id }) => {
		const box = document.getElementById(id)?.getBoundingClientRect();
		return box !== undefined && box.bottom > TOP_LINE && box.top < window.innerHeight * 0.4;
	});
	return inView?.id ?? null;
}

/**
 * Right-rail "On This Page" TOC with scroll-spy. The section being read is
 * highlighted; clicking an entry highlights that entry until the reader
 * scrolls, even when the page is too short to bring its section to the top.
 */
export function OnThisPage({ sections }: { sections: readonly TocSection[] }) {
	const [activeId, setActiveId] = useState<string | null>(sections[0]?.id ?? null);
	// The entry the reader chose, by click or by the URL hash.
	const chosenId = useRef<string | null>(null);

	useEffect(() => {
		const readHash = () => {
			const hash = window.location.hash.slice(1);
			chosenId.current = sections.some((s) => s.id === hash) ? hash : null;
		};
		readHash();

		const update = () => {
			const next = chosenId.current ?? sectionInView(sections);
			if (next !== null) setActiveId(next);
		};
		// Back and Forward move between sections without a click on the page.
		const onHashChange = () => {
			readHash();
			update();
		};
		const release = () => {
			chosenId.current = null;
		};
		const releaseEvents = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

		const frame = requestAnimationFrame(update);
		window.addEventListener("scroll", update, { passive: true });
		window.addEventListener("hashchange", onHashChange);
		for (const type of releaseEvents) window.addEventListener(type, release, { passive: true });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", update);
			window.removeEventListener("hashchange", onHashChange);
			for (const type of releaseEvents) window.removeEventListener(type, release);
		};
	}, [sections]);

	const choose = (id: string) => {
		chosenId.current = id;
		setActiveId(id);
	};

	return (
		<nav
			aria-label="On this page"
			className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-48 shrink-0 overflow-y-auto py-6 pl-4 xl:block print:hidden"
		>
			<p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
				On This Page
			</p>
			<ul className="space-y-1.5">
				{sections.map((section) => {
					const isActive = activeId === section.id;
					return (
						<li key={section.id}>
							<a
								href={`#${section.id}`}
								onClick={() => choose(section.id)}
								className={cn(
									"block text-sm transition-all duration-200 ease-out",
									isActive
										? "font-medium text-foreground"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{section.title}
							</a>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
