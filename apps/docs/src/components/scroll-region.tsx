import type { ReactNode } from "react";

/**
 * Bordered frame for a wide table: it scrolls sideways on small screens.
 *
 * Focusable because Safari, unlike Chrome and Firefox, does not let the
 * keyboard reach a scrolling box on its own.
 * @param props - Component props
 * @param props.label - Accessible name of the region
 * @param props.children - The table
 * @returns The scrolling region
 */
export function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div
			role="region"
			aria-label={label}
			tabIndex={0}
			className="overflow-x-auto rounded-lg border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
		>
			{children}
		</div>
	);
}
