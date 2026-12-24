"use client";

import { useState } from "react";
import { SearchField } from "@hex-core/components";

const PEOPLE = ["Ada Lovelace", "Alan Turing", "Grace Hopper", "Katherine Johnson"];

/**
 * Search field filtering a short list, plus its empty and disabled states.
 * @returns The demo.
 */
export function SearchFieldDemo() {
	const [query, setQuery] = useState("a");
	const shown = PEOPLE.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));

	return (
		<div className="grid w-full max-w-sm gap-4">
			<div className="grid gap-2">
				<SearchField aria-label="Filter people" value={query} onValueChange={setQuery} />
				<p role="status" className="text-xs text-muted-foreground">
					{shown.length} of {PEOPLE.length} people
				</p>
				<ul className="grid gap-1 text-sm">
					{shown.map((name) => (
						<li key={name}>{name}</li>
					))}
				</ul>
			</div>
			<SearchField aria-label="Search orders" placeholder="Search orders" />
			<SearchField aria-label="Search archive" placeholder="Search is off" disabled />
		</div>
	);
}
