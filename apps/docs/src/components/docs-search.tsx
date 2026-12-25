"use client";

import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
import { useDocsSearch } from "../lib/use-docs-search";
import type { SearchResult } from "../lib/search";
import { SearchHighlight } from "./search-highlight";

/**
 * Global command palette. Pure presentation — all logic lives in
 * `useDocsSearch`. Keyboard-first: ⌘K opens, arrows traverse, Enter navigates,
 * Esc closes.
 */
export function DocsSearch() {
	const s = useDocsSearch();
	const hasResults = s.results.length > 0;

	return (
		<>
			<button
				type="button"
				onClick={() => s.setOpen(true)}
				className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all duration-200 ease-out hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:h-8 lg:w-full lg:max-w-sm lg:justify-between lg:gap-2 lg:border lg:border-input lg:bg-background lg:px-3 lg:text-sm"
			>
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 lg:hidden" aria-hidden="true">
					<circle cx="11" cy="11" r="8" />
					<line x1="21" y1="21" x2="16.65" y2="16.65" />
				</svg>
				<span className="hidden items-center gap-2 lg:flex">
					<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
						<circle cx="11" cy="11" r="8" />
						<line x1="21" y1="21" x2="16.65" y2="16.65" />
					</svg>
					Search docs
				</span>
				<kbd className="hidden items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground lg:inline-flex">
					⌘K
				</kbd>
				<span className="sr-only lg:hidden">Search docs</span>
			</button>

			<Dialog
				open={s.open}
				onClose={s.setOpen}
				aria-label="Search docs"
				className="relative z-50"
			>
				<DialogBackdrop className="fixed inset-0 bg-background/80 backdrop-blur-sm" />
				<div className="fixed inset-0 flex items-start justify-center p-4 sm:pt-[20vh]">
					<DialogPanel className="w-full max-w-xl overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg">
						<div className="flex items-center border-b px-3">
							<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true">
								<circle cx="11" cy="11" r="8" />
								<line x1="21" y1="21" x2="16.65" y2="16.65" />
							</svg>
							<input
								// biome-ignore lint/a11y/noAutofocus: command palette input is expected to grab focus on open
								autoFocus
								type="text"
								role="combobox"
								aria-expanded={hasResults}
								aria-controls={hasResults ? s.listId : undefined}
								aria-activedescendant={hasResults ? s.optionId(s.highlighted) : undefined}
								aria-autocomplete="list"
								value={s.query}
								onChange={(e) => s.setQuery(e.target.value)}
								onKeyDown={s.onInputKey}
								placeholder="Search docs…"
								className="flex h-11 w-full bg-transparent text-base outline-none md:text-sm placeholder:text-muted-foreground"
								aria-label="Search query"
							/>
							<kbd className="ml-2 hidden rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
								ESC
							</kbd>
						</div>
						{s.showSuggestions ? (
							<EmptyStateSuggestions
								query={s.query.trim()}
								suggestions={s.suggestions}
								onPick={s.navigate}
							/>
						) : null}
						<p role="status" className="sr-only">
							{resultCount(s.query, s.results.length)}
						</p>
						<ul
							id={s.listId}
							role="listbox"
							aria-label="Search results"
							hidden={!hasResults}
							className="max-h-80 overflow-y-auto p-1"
						>
							{s.results.map((r, i) => (
								<ResultRow
									key={r.name}
									id={s.optionId(i)}
									result={r}
									query={s.query}
									highlighted={i === s.highlighted}
									onHover={() => s.onResultHover(i)}
									onPick={() => s.navigate(r)}
								/>
							))}
						</ul>
					</DialogPanel>
				</div>
			</Dialog>
		</>
	);
}

/**
 * What a screen reader hears when the results change.
 * @param query - The typed text
 * @param count - Number of results shown
 * @returns The announcement, empty before anything is typed
 */
function resultCount(query: string, count: number): string {
	if (query.trim().length === 0) return "";
	if (count === 0) return "No results";
	return count === 1 ? "1 result" : `${count} results`;
}

/** Empty-state "try one of these" chip list. */
function EmptyStateSuggestions({
	query,
	suggestions,
	onPick,
}: {
	query: string;
	suggestions: SearchResult[];
	onPick: (r: SearchResult) => void;
}) {
	return (
		<div className="px-3 pt-3 pb-1">
			<p className="text-xs text-muted-foreground">
				No results for {`"${query}"`}. Try one of these:
			</p>
			<ul className="mt-2 flex flex-wrap gap-1.5">
				{suggestions.map((s) => (
					<li key={s.name}>
						<button
							type="button"
							onClick={() => onPick(s)}
							className="inline-flex items-center rounded-md border px-2 py-1 text-xs text-foreground transition-all duration-200 ease-out hover:bg-accent"
						>
							{s.displayName}
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}

/** One result row in the palette. */
function ResultRow({
	id,
	result,
	query,
	highlighted,
	onHover,
	onPick,
}: {
	id: string;
	result: SearchResult;
	query: string;
	highlighted: boolean;
	onHover: () => void;
	onPick: () => void;
}) {
	return (
		<li
			id={id}
			role="option"
			aria-selected={highlighted}
			onClick={onPick}
			onMouseMove={onHover}
			className={`flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-sm px-3 py-2 text-left transition-all duration-200 ease-out ${
				highlighted ? "bg-accent text-accent-foreground" : "text-foreground"
			}`}
		>
			<span className="flex w-full items-center justify-between gap-2 text-sm font-medium">
				<span>
					<SearchHighlight text={result.displayName} query={query} />
				</span>
				<span className="text-[10px] uppercase tracking-wide text-muted-foreground">
					{result.category}
				</span>
			</span>
			<span className="line-clamp-1 text-xs text-muted-foreground">
				<SearchHighlight text={result.description} query={query} />
			</span>
		</li>
	);
}
