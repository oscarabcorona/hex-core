"use client";

import { Lightbox, LightboxTrigger } from "@hex-core/components";

/**
 * Draw a small landscape as an inline image.
 * @param sky - Fill of the sky
 * @param land - Fill of the hills
 * @param peak - Height of the hill
 * @returns A data address
 */
function scene(sky: string, land: string, peak: number): string {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320"><rect width="480" height="320" fill="${sky}"/><path d="M0 260 160 ${peak}l110 100 80-60 130 140v80H0z" fill="${land}"/></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const IMAGES = [
	{
		src: scene("lightsteelblue", "darkslategray", 90),
		alt: "Dark hills under a pale morning sky",
		caption: "North ridge, 6:40 in the morning.",
	},
	{
		src: scene("navajowhite", "sienna", 140),
		alt: "Red hills in evening light",
		caption: "The same ridge in October.",
	},
	{ src: scene("lavender", "slategray", 60), alt: "Gray peak in fog" },
];

/**
 * A row of thumbnails that open full screen.
 * @returns The demo
 */
export function LightboxDemo() {
	return (
		<Lightbox images={IMAGES}>
			<div className="grid w-full max-w-lg grid-cols-3 gap-3">
				{IMAGES.map((image, index) => (
					<LightboxTrigger key={image.alt} index={index} className="aspect-[3/2]" />
				))}
			</div>
		</Lightbox>
	);
}
