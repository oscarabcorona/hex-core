"use client";

import * as React from "react";
import {
	Button,
	Label,
	NoticeBar,
	type PersistentStorage,
	Switch,
	Textarea,
	usePersistentState,
} from "@hex-core/components";

let blocked = false;

/** The browser's storage, with a switch that makes it refuse to write. */
const demoStorage: PersistentStorage = {
	getItem: (key) => window.localStorage.getItem(key),
	setItem: (key, value) => {
		if (blocked) throw new Error("The storage is full");
		window.localStorage.setItem(key, value);
	},
};

/**
 * Check a stored note.
 * @param stored - What was read
 * @returns The note
 */
function parseNote(stored: unknown): string {
	if (typeof stored !== "string") throw new TypeError("not a note");
	return stored;
}

/**
 * NoticeBar demo: a note kept by `usePersistentState`, with a bar that stays
 * while the note is not saved, below it a sticky heading that makes room, and
 * a closable bar.
 * @returns The demo
 */
export function NoticeBarDemo() {
	const [note, setNote, status] = usePersistentState("hex-notice-bar-demo", "", {
		parse: parseNote,
		storage: () => demoStorage,
	});
	const [refuse, setRefuse] = React.useState(false);

	React.useEffect(() => {
		blocked = refuse;
		return () => {
			blocked = false;
		};
	}, [refuse]);

	return (
		<div className="grid w-full max-w-lg gap-6">
			<div
				role="group"
				aria-label="Note editor"
				className="h-72 overflow-y-auto rounded-md border border-border"
			>
				<NoticeBar
					open={status !== "saved"}
					tone="warning"
					action={
						<Button size="sm" variant="outline" onClick={() => setNote((current) => current)}>
							Try now
						</Button>
					}
				>
					Your note is not saved. Keep this page open.
				</NoticeBar>
				<div className="sticky top-[var(--notice-bar-top,0px)] z-10 border-b border-border bg-background px-4 py-2 text-sm font-medium">
					Note
				</div>
				<div className="grid gap-4 p-4">
					<div className="flex items-center gap-2">
						<Switch id="notice-bar-refuse" checked={refuse} onCheckedChange={setRefuse} />
						<Label htmlFor="notice-bar-refuse">Refuse to save</Label>
					</div>
					<Textarea
						aria-label="Your note"
						rows={8}
						placeholder="Write something, then reload the page"
						value={note}
						onChange={(event) => setNote(event.target.value)}
					/>
				</div>
			</div>
			<div className="overflow-hidden rounded-md border border-border">
				<p className="p-4 text-sm text-muted-foreground">A bar at the bottom that can be closed.</p>
				<NoticeBar side="bottom" sticky={false} closable aria-label="Trial">
					Your trial ends in 3 days.
				</NoticeBar>
			</div>
		</div>
	);
}
