"use client";

import { useEffect, useRef } from "react";
import { BackToTop } from "@hex-core/components";

const NOTES = Array.from({ length: 16 }, (_, i) => `Changelog entry ${i + 1}`);

/**
 * BackToTop demo: a list that starts scrolled down, so the button is visible.
 * @returns The demo.
 */
export function BackToTopDemo() {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (ref.current) ref.current.scrollTop = 200;
	}, []);

	return (
		<div className="relative w-full max-w-sm">
			<div
				ref={ref}
				role="region"
				aria-label="Changelog"
				tabIndex={0}
				className="h-64 overflow-y-auto rounded-md border border-border text-sm"
			>
				<ul className="divide-y divide-border">
					{NOTES.map((note) => (
						<li key={note} className="px-4 py-3">
							{note}
						</li>
					))}
				</ul>
			</div>
			<BackToTop container={ref} threshold={100} />
		</div>
	);
}
