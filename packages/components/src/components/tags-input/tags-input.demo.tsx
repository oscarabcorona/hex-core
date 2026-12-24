"use client";

import { Label, TagsInput } from "@hex-core/components";

/**
 * Accept text shaped like an email address.
 * @param tag - The typed text
 * @returns `true`, or the message to show
 */
function checkEmail(tag: string): boolean | string {
	return /^\S+@\S+\.\S+$/.test(tag) || `${tag} is not an email address`;
}

/**
 * TagsInput demo: free text with a limit, validated emails, and disabled.
 * @returns The demo
 */
export function TagsInputDemo() {
	return (
		<div className="grid w-full max-w-md gap-6">
			<div className="grid gap-2">
				<Label htmlFor="tags-input-demo-topics">Topics (up to 5)</Label>
				<TagsInput
					id="tags-input-demo-topics"
					defaultValue={["react", "accessibility", "design systems"]}
					maxTags={5}
				/>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="tags-input-demo-invite">Invite people</Label>
				<TagsInput
					id="tags-input-demo-invite"
					placeholder="name@company.com, Enter or comma to add"
					delimiters={[",", ";", " "]}
					validate={checkEmail}
					tagVariant="outline"
				/>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="tags-input-demo-locked">Labels</Label>
				<TagsInput id="tags-input-demo-locked" defaultValue={["archived"]} disabled />
			</div>
		</div>
	);
}
