"use client";

import { ImageCompare } from "@hex-core/components";

/** Stand-in for a page screenshot, so the demo ships no image files. */
function PageSketch({ built = false }: { built?: boolean }) {
	return (
		<div className="flex size-full flex-col gap-4 bg-background p-6">
			<div className="flex items-center justify-between">
				<span className="h-3 w-16 rounded bg-foreground" />
				<span className="flex gap-2">
					<span className="h-2 w-10 rounded bg-muted-foreground/40" />
					<span className="h-2 w-10 rounded bg-muted-foreground/40" />
				</span>
			</div>
			<div className={built ? "flex-1 rounded-lg bg-chart-2/50" : "flex-1 rounded-lg bg-chart-2"} />
			<span className={built ? "h-4 w-1/2 rounded bg-foreground" : "h-4 w-2/3 rounded bg-foreground"} />
			<span className="h-2 w-1/2 rounded bg-muted-foreground/40" />
		</div>
	);
}

/** ImageCompare demo: the slider, then both pictures side by side. */
export function ImageCompareDemo() {
	return (
		<div className="flex w-full max-w-2xl flex-col gap-8">
			<ImageCompare
				beforeLabel="Design"
				afterLabel="Built"
				before={<PageSketch />}
				after={<PageSketch built />}
			/>
			<ImageCompare
				mode="side-by-side"
				beforeLabel="Design"
				afterLabel="Built"
				before={<PageSketch />}
				after={<PageSketch built />}
			/>
		</div>
	);
}
