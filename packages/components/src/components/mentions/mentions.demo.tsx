"use client";

import * as React from "react";
import { Label, type MentionMatch, type MentionOption, Mentions } from "@hex-core/components";

const PEOPLE: MentionOption[] = [
	{ value: "ada", label: "Ada Lovelace", description: "Engineering" },
	{ value: "grace", label: "Grace Hopper", description: "Compilers" },
	{ value: "katherine", label: "Katherine Johnson", description: "Research" },
	{ value: "margaret", label: "Margaret Hamilton", description: "On leave", disabled: true },
];

const ISSUES: MentionOption[] = [
	{ value: "412", label: "412", description: "Focus ring clipped in Safari" },
	{ value: "415", label: "415", description: "Add a dark theme" },
];

/**
 * Mentions demo: people after `@` with the reported list, and issues after `#`.
 * @returns The demo
 */
export function MentionsDemo() {
	const [text, setText] = React.useState("Thanks @Ada Lovelace, can you review this?");
	const [mentions, setMentions] = React.useState<MentionMatch[]>([
		{ value: "ada", label: "Ada Lovelace", start: 7, end: 20 },
	]);
	return (
		<div className="grid w-full max-w-md gap-6">
			<div className="grid gap-2">
				<Label htmlFor="mentions-demo-comment">Comment</Label>
				<Mentions
					id="mentions-demo-comment"
					options={PEOPLE}
					value={text}
					onValueChange={(next, found) => {
						setText(next);
						setMentions(found);
					}}
				/>
				<p className="text-xs text-muted-foreground">
					Will notify: {mentions.map((mention) => mention.label).join(", ") || "nobody"}
				</p>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="mentions-demo-issues">Release note</Label>
				<Mentions
					id="mentions-demo-issues"
					options={ISSUES}
					trigger="#"
					placeholder="Type # to link an issue"
				/>
			</div>
		</div>
	);
}
