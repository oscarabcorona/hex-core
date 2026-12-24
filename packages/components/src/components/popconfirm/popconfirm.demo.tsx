"use client";

import { Button, Popconfirm } from "@hex-core/components";
import * as React from "react";

/**
 * Popconfirm demo: a plain question and an async action with a pending state.
 * @returns Two triggers and a line that reports the result.
 */
export function PopconfirmDemo() {
	const [message, setMessage] = React.useState("Nothing changed yet.");
	return (
		<div className="grid justify-items-start gap-3">
			<div className="flex flex-wrap gap-3">
				<Popconfirm
					title="Archive this project?"
					description="You can restore it at any time."
					confirmLabel="Archive"
					onConfirm={() => setMessage("Project archived.")}
				>
					<Button variant="outline">Archive project</Button>
				</Popconfirm>
				<Popconfirm
					title="Remove Ana from the team?"
					description="She loses access right away. You can invite her again."
					confirmLabel="Remove"
					variant="destructive"
					onConfirm={async () => {
						await new Promise((resolve) => setTimeout(resolve, 1200));
						setMessage("Ana was removed.");
					}}
				>
					<Button variant="outline">Remove member</Button>
				</Popconfirm>
			</div>
			<p aria-live="polite" className="text-sm text-muted-foreground">
				{message}
			</p>
		</div>
	);
}
