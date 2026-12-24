"use client";

import {
	BasicSelect,
	Field,
	FieldControl,
	FieldDescription,
	FieldError,
	FieldLabel,
	Textarea,
} from "@hex-core/components";

/**
 * Fields with help text, a server error, a custom rule and other controls.
 * @returns The demo.
 */
export function FieldDemo() {
	return (
		<div className="grid w-full max-w-sm gap-5">
			<Field name="email">
				<FieldLabel>Email</FieldLabel>
				<FieldControl type="email" placeholder="you@example.com" required />
				<FieldDescription>We only use it for receipts.</FieldDescription>
				<FieldError />
			</Field>
			<Field name="username" invalid>
				<FieldLabel>Username</FieldLabel>
				<FieldControl defaultValue="admin" />
				<FieldError>That username is taken.</FieldError>
			</Field>
			<Field
				name="slug"
				validationMode="onChange"
				validate={(value) =>
					/^[a-z-]*$/.test(String(value)) ? null : "Use lowercase letters and dashes."
				}
			>
				<FieldLabel>Project address</FieldLabel>
				<FieldControl defaultValue="atlas" />
				<FieldError />
			</Field>
			<Field name="role">
				<FieldLabel>Role</FieldLabel>
				<FieldControl asChild>
					<BasicSelect>
						<option value="editor">Editor</option>
						<option value="viewer">Viewer</option>
					</BasicSelect>
				</FieldControl>
			</Field>
			<Field name="bio" disabled>
				<FieldLabel>Bio</FieldLabel>
				<FieldControl asChild>
					<Textarea rows={2} placeholder="Locked by your administrator" />
				</FieldControl>
			</Field>
		</div>
	);
}
