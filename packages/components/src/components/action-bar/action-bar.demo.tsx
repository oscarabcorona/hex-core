"use client";

import { useState } from "react";
import { ActionBar, Button, Checkbox } from "@hex-core/components";

const FILES = ["Brand guide.pdf", "Launch plan.docx", "Budget.xlsx"];

/**
 * ActionBar demo: two files start selected, so the bar is visible below the list.
 * @returns The demo.
 */
export function ActionBarDemo() {
	const [selected, setSelected] = useState<string[]>(FILES.slice(0, 2));

	return (
		<div className="flex w-full max-w-md flex-col gap-4">
			<ul className="divide-y divide-border rounded-md border border-border text-sm">
				{FILES.map((file) => (
					<li key={file}>
						<label className="flex items-center gap-3 px-4 py-3">
							<Checkbox
								checked={selected.includes(file)}
								onCheckedChange={(checked) =>
									setSelected((current) =>
										checked === true ? [...current, file] : current.filter((name) => name !== file),
									)
								}
							/>
							{file}
						</label>
					</li>
				))}
			</ul>
			<ActionBar position="static" count={selected.length} onClear={() => setSelected([])}>
				<Button size="sm" variant="outline">
					Move
				</Button>
				<Button size="sm" variant="outline">
					Download
				</Button>
			</ActionBar>
		</div>
	);
}
