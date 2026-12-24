"use client";

import {
	Carousel,
	CarouselContent,
	CarouselDots,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
} from "@hex-core/components";

const STORIES = [
	{ quote: "We cut review time from two days to an afternoon.", name: "Mara, design lead" },
	{ quote: "New people ship on their first day now.", name: "Idris, engineering manager" },
	{ quote: "One list of components, and nobody argues about it.", name: "Sofia, product" },
	{ quote: "Dark mode took us an hour.", name: "Ken, frontend" },
];

/**
 * Customer quotes with arrows and dots below them.
 * @returns The demo
 */
export function CarouselDemo() {
	return (
		<Carousel aria-label="Customer stories" className="max-w-md">
			<CarouselContent>
				{STORIES.map((story) => (
					<CarouselItem key={story.name}>
						<figure className="flex h-44 flex-col justify-between rounded-md border border-border bg-card p-6 text-card-foreground">
							<blockquote className="text-lg font-medium leading-snug">{story.quote}</blockquote>
							<figcaption className="text-sm text-muted-foreground">{story.name}</figcaption>
						</figure>
					</CarouselItem>
				))}
			</CarouselContent>
			<div className="flex items-center justify-between">
				<CarouselPrevious />
				<CarouselDots />
				<CarouselNext />
			</div>
		</Carousel>
	);
}
