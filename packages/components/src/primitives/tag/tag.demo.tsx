"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Tag } from "@hex-core/components";

const INITIAL_FILTERS = ["urgent", "design", "shipped"];

export function TagDemo() {
	const [filters, setFilters] = useState<string[]>(INITIAL_FILTERS);
	const listRef = useRef<HTMLDivElement>(null);

	/**
	 * Remove a filter, and move focus to what took its place. Its button is
	 * gone, so the keyboard would otherwise start again at the top of the page.
	 * @param index - Its position
	 */
	const remove = (index: number) => {
		flushSync(() => setFilters((prev) => prev.filter((_, i) => i !== index)));
		const buttons = listRef.current?.querySelectorAll("button") ?? [];
		buttons[Math.min(index, buttons.length - 1)]?.focus();
	};

	return (
		<div className="flex w-full max-w-lg flex-col gap-6">
			<div>
				<p className="mb-2 text-xs font-medium text-muted-foreground">Variants</p>
				<div className="flex flex-wrap items-center gap-2">
					<Tag>Default</Tag>
					<Tag variant="secondary">Secondary</Tag>
					<Tag variant="outline">Outline</Tag>
					<Tag variant="destructive">Destructive</Tag>
				</div>
			</div>
			<div>
				<p className="mb-2 text-xs font-medium text-muted-foreground">Dismissable filters</p>
				<div ref={listRef} className="flex flex-wrap items-center gap-2">
					{filters.length > 0 ? (
						filters.map((f, index) => (
							<Tag
								key={f}
								variant="secondary"
								onRemove={() => remove(index)}
							>
								{f}
							</Tag>
						))
					) : (
						<button
							type="button"
							className="text-sm text-muted-foreground underline-offset-2 hover:underline"
							onClick={() => {
								flushSync(() => setFilters(INITIAL_FILTERS));
								listRef.current?.querySelector("button")?.focus();
							}}
						>
							Reset filters
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
