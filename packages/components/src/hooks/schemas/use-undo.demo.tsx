"use client";

import * as React from "react";
import { Button, Input, Toaster, type UndoResult, toast, useUndo } from "@hex-core/components";

interface Folder {
	id: string;
	name: string;
}

/**
 * useUndo demo: rename and remove, each with its own Undo in a toast. Rename a
 * folder twice and use the older toast to see a step refused with its reason.
 * @returns The demo.
 */
export function UseUndoDemo() {
	const [folders, setFolders] = React.useState<Folder[]>([
		{ id: "plans", name: "Plans" },
		{ id: "notes", name: "Notes" },
		{ id: "photos", name: "Photos" },
	]);
	const history = useUndo({ limit: 20 });
	const undoButton = React.useRef<HTMLButtonElement>(null);

	const say = (result: UndoResult) => {
		if (!result.ok) toast.error(result.message);
	};
	const undoStep = (id: number) => {
		say(history.undo(id));
		// The toast goes away with the button that was pressed.
		undoButton.current?.focus();
	};
	const offerUndo = (id: number, text: string) => {
		toast(text, { action: { label: "Undo", onClick: () => undoStep(id) } });
	};

	const setName = (id: string, name: string) =>
		setFolders((now) => now.map((folder) => (folder.id === id ? { ...folder, name } : folder)));

	const rename = (folder: Folder, name: string) => {
		if (name === "" || name === folder.name) return;
		const step = history.run({
			label: `Rename ${folder.name} to ${name}`,
			keys: [folder.id],
			redo: () => setName(folder.id, name),
			undo: () => setName(folder.id, folder.name),
		});
		offerUndo(step, `Renamed to ${name}`);
	};

	const remove = (folder: Folder, index: number) => {
		const step = history.run({
			label: `Remove ${folder.name}`,
			keys: [folder.id],
			redo: () => setFolders((now) => now.filter((other) => other.id !== folder.id)),
			undo: () => setFolders((now) => [...now.slice(0, index), folder, ...now.slice(index)]),
		});
		offerUndo(step, `${folder.name} removed`);
		// The row is gone, so the focus goes to the way back.
		undoButton.current?.focus();
	};

	return (
		<div className="grid w-full max-w-md gap-4">
			<Toaster position="bottom-right" expand />
			<div className="flex gap-2">
				{/* Never disabled: that would drop the focus after the last step. With none left, it says so. */}
				<Button ref={undoButton} size="sm" variant="outline" onClick={() => say(history.undo())}>
					Undo
				</Button>
				<Button size="sm" variant="outline" onClick={() => say(history.redo())}>
					Redo
				</Button>
			</div>
			<ul className="grid gap-2">
				{folders.map((folder, index) => (
					<li key={folder.id} className="flex gap-2">
						<Input
							key={folder.name}
							aria-label={`Name of ${folder.name}`}
							defaultValue={folder.name}
							onBlur={(event) => rename(folder, event.currentTarget.value.trim())}
						/>
						<Button variant="ghost" onClick={() => remove(folder, index)}>
							Remove<span className="sr-only"> {folder.name}</span>
						</Button>
					</li>
				))}
			</ul>
			<ol aria-label="Changes" className="grid gap-1 text-sm text-muted-foreground">
				{history.steps.map((step) => (
					<li key={step.id}>
						{step.label}
						{step.state === "undone" ? " (undone)" : null}
					</li>
				))}
			</ol>
		</div>
	);
}
