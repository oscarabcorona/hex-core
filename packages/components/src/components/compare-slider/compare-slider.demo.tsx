"use client";

import { CompareSlider } from "@hex-core/components";

/**
 * Draw the same landscape in color or in gray.
 * @returns A decorative scene with an accessible name
 */
function Scene({ name, muted }: { name: string; muted: boolean }) {
	return (
		<svg
			viewBox="0 0 480 270"
			role="img"
			aria-label={name}
			preserveAspectRatio="xMidYMid slice"
			style={{ filter: muted ? "grayscale(1)" : undefined }}
		>
			<rect width="480" height="270" fill="hsl(var(--chart-3) / 0.35)" />
			<circle cx="360" cy="80" r="34" fill="hsl(var(--chart-4))" />
			<path d="M0 200 120 90l90 90 70-60 200 130v20H0z" fill="hsl(var(--chart-2))" />
			<path d="M0 230 160 170l140 60 180-40v80H0z" fill="hsl(var(--chart-1))" />
		</svg>
	);
}

/**
 * A photo edit compared from side to side.
 * @returns The demo
 */
export function CompareSliderDemo() {
	return (
		<CompareSlider
			className="aspect-video max-w-lg"
			label="Compare the photo before and after the edit"
			beforeLabel="Original"
			afterLabel="Edited"
			before={<Scene name="Mountains at sunset, in gray" muted />}
			after={<Scene name="Mountains at sunset, in color" muted={false} />}
		/>
	);
}
