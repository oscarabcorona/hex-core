"use client";

import { useState } from "react";
import { PreviewCard } from "@hex-core/components";

const DESIGNS = [
	{
		id: "warm",
		title: "Warm editorial",
		tags: ["Food", "Photo-led", "Serif"],
		meta: "92% match",
		reason: "Large photos and a short menu, like the request.",
		tone: "bg-chart-1",
	},
	{
		id: "quiet",
		title: "Quiet grid",
		tags: ["Portfolio", "Minimal"],
		meta: "81% match",
		reason: "Keeps prices and hours on the first screen.",
		tone: "bg-chart-2",
	},
];

/** PreviewCard demo: two designs, one of them chosen. */
export function PreviewCardDemo() {
	const [chosen, setChosen] = useState<string | null>("warm");
	return (
		<div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
			{DESIGNS.map(({ id, tone, ...design }) => (
				<PreviewCard
					key={id}
					{...design}
					image={
						<div className="flex size-full flex-col gap-3 bg-background p-4">
							<span className={`flex-1 rounded-md ${tone}`} />
							<span className="h-3 w-2/3 rounded bg-foreground" />
							<span className="h-2 w-1/2 rounded bg-muted-foreground/40" />
						</div>
					}
					selected={chosen === id}
					onSelectedChange={(selected) => setChosen(selected ? id : null)}
				/>
			))}
		</div>
	);
}
