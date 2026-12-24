"use client";

import { useRef } from "react";
import { TableOfContents } from "@hex-core/components";

const SECTIONS = [
	{ title: "Install", level: 2 },
	{ title: "Requirements", level: 3 },
	{ title: "Set up a project", level: 3 },
	{ title: "Configure", level: 2 },
	{ title: "Deploy", level: 2 },
];

/**
 * TableOfContents demo: headings found in a scrolling article, with the current one marked.
 * @returns The demo.
 */
export function TableOfContentsDemo() {
	const article = useRef<HTMLDivElement>(null);

	return (
		<div className="grid w-full max-w-xl grid-cols-1 gap-6 sm:grid-cols-[1fr_12rem]">
			<div
				ref={article}
				role="region"
				aria-label="Guide"
				tabIndex={0}
				className="h-72 overflow-y-auto rounded-md border border-border p-4"
			>
				{SECTIONS.map(({ title, level }) => {
					const Heading = level === 2 ? "h2" : "h3";
					return (
						<section key={title} className="mb-6 min-h-32 text-sm">
							<Heading className="mb-2 font-semibold">{title}</Heading>
							<p className="text-muted-foreground">
								Scroll this guide and the matching link in the table of contents is marked as current.
							</p>
						</section>
					);
				})}
			</div>
			<TableOfContents container={article} scrollContainer={article} offset={24} />
		</div>
	);
}
