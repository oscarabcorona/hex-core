"use client";

import { Label, RichText } from "@hex-core/components";

const CONTENT = [
	"<h2>Launch notes</h2>",
	"<p>The new editor saves <strong>HTML</strong> and <em>JSON</em>. Read the <a href=\"https://example.com/guide\">guide</a> first.</p>",
	"<ul><li><p>Keyboard shortcuts for every button</p></li><li><p>Safe links only</p></li></ul>",
	"<blockquote><p>Ship it on Tuesday.</p></blockquote>",
].join("");

/**
 * Demo: an editor with content, an empty one with fewer tools, and a read-only one.
 * @returns Three editors.
 */
export function RichTextDemo() {
	return (
		<div className="flex w-full max-w-2xl flex-col gap-6">
			<div className="flex flex-col gap-2">
				<Label id="rich-text-demo-notes">Notes</Label>
				<RichText aria-labelledby="rich-text-demo-notes" defaultValue={CONTENT} />
			</div>
			<div className="flex flex-col gap-2">
				<Label id="rich-text-demo-reply">Reply</Label>
				<RichText
					aria-labelledby="rich-text-demo-reply"
					placeholder="Write a reply"
					tools={["bold", "italic", "bullet-list", "link"]}
				/>
			</div>
			<RichText aria-label="Published note" readOnly defaultValue="<p>This note is <strong>published</strong> and can't be edited.</p>" />
		</div>
	);
}
