"use client";

import * as React from "react";
import { Button, Label, Textarea, usePersistentState } from "@hex-core/components";

/**
 * Accept only text from storage.
 * @returns The stored text
 * @throws {Error} When something else is stored
 */
function parseText(stored: unknown): string {
	if (typeof stored !== "string") throw new Error("Not a text");
	return stored;
}

/** What each status means to the person who writes. */
const STATUS_TEXT = {
	saved: "Kept in this browser. Reload the page to see it again.",
	failing: "Not kept yet. Leave this page open while it tries again.",
	unavailable: "This browser keeps nothing. The text goes when you close the page.",
};

/**
 * usePersistentState demo: a draft that is still there after a reload, and a
 * line that says whether it is kept.
 * @returns The demo.
 */
export function UsePersistentStateDemo() {
	const [draft, setDraft, status] = usePersistentState("hex-demo-draft", "", { parse: parseText });
	const id = React.useId();
	return (
		<div className="grid w-full max-w-md gap-2">
			<Label htmlFor={id}>Draft</Label>
			<Textarea
				id={id}
				value={draft}
				aria-describedby={`${id}-status`}
				placeholder="Write something, then reload the page"
				onChange={(event) => setDraft(event.target.value)}
			/>
			<div className="flex items-start justify-between gap-4">
				<p id={`${id}-status`} role="status" className="text-sm text-muted-foreground">
					{STATUS_TEXT[status]}
				</p>
				<Button size="sm" variant="outline" onClick={() => setDraft("")}>
					Clear
				</Button>
			</div>
		</div>
	);
}
