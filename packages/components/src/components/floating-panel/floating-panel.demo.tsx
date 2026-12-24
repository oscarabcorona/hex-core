"use client";

import { useRef } from "react";
import { FloatingPanel } from "@hex-core/components";

/**
 * FloatingPanel demo: a notes window that moves and resizes inside the dashed area.
 * @returns The demo.
 */
export function FloatingPanelDemo() {
	const area = useRef<HTMLDivElement>(null);

	return (
		<div
			ref={area}
			className="relative h-80 w-full max-w-xl overflow-hidden rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground"
		>
			The page behind stays usable.
			<FloatingPanel
				title="Call notes"
				defaultOpen
				boundary={area}
				defaultBounds={{ x: 120, y: 60, width: 300, height: 190 }}
			>
				<p>Asked about the annual plan. Send the comparison sheet before Friday.</p>
			</FloatingPanel>
		</div>
	);
}
