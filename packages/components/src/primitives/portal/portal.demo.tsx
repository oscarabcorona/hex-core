"use client";

import { useState } from "react";
import { Portal } from "@hex-core/components";

/**
 * Portal demo: a badge written inside a clipped box renders into the box beside it.
 * @returns The demo.
 */
export function PortalDemo() {
	const [target, setTarget] = useState<HTMLDivElement | null>(null);

	return (
		<div className="grid w-full max-w-lg grid-cols-2 gap-4 text-sm">
			<div className="h-28 overflow-hidden rounded-md border border-border p-3">
				<p className="font-medium">Source</p>
				<p className="text-muted-foreground">The note is written here.</p>
				<Portal container={target}>
					<p className="mt-2 rounded-md bg-secondary px-2 py-1 text-secondary-foreground">
						Rendered through a portal
					</p>
				</Portal>
			</div>
			<div ref={setTarget} className="h-28 rounded-md border border-dashed border-border p-3">
				<p className="font-medium">Container</p>
			</div>
		</div>
	);
}
