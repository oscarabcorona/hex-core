"use client";

import { useState } from "react";
import { Label, PasswordField, Progress } from "@hex-core/components";

const MIN_LENGTH = 12;

/**
 * Password fields for sign-in, sign-up with a strength slot, and disabled.
 * @returns The demo.
 */
export function PasswordFieldDemo() {
	const [password, setPassword] = useState("river-lamp");
	const missing = Math.max(0, MIN_LENGTH - password.length);

	return (
		<div className="grid w-full max-w-xs gap-4">
			<div className="grid gap-1.5">
				<Label htmlFor="password-field-current">Password</Label>
				<PasswordField id="password-field-current" defaultValue="correct-horse" />
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="password-field-new">New password</Label>
				<PasswordField
					id="password-field-new"
					autoComplete="new-password"
					defaultRevealed
					value={password}
					onValueChange={setPassword}
					strength={
						<div className="grid gap-1.5">
							<Progress
								aria-label="Password length"
								value={Math.min(100, (password.length / MIN_LENGTH) * 100)}
							/>
							<span>{missing === 0 ? "Long enough" : `${missing} more characters needed`}</span>
						</div>
					}
				/>
			</div>
			<div className="grid gap-1.5">
				<Label htmlFor="password-field-disabled">Disabled</Label>
				<PasswordField id="password-field-disabled" defaultValue="secret" disabled />
			</div>
		</div>
	);
}
