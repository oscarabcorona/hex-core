import { ScrollShadow } from "@hex-core/components";

const RELEASES = Array.from({ length: 12 }, (_, i) => `Release 2.${12 - i}`);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August"];

/**
 * ScrollShadow demo: a vertical list and a horizontal row, each fading where more content waits.
 * @returns The demo.
 */
export function ScrollShadowDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-6">
			<ScrollShadow aria-label="Releases" className="h-44 border border-border">
				<ul className="divide-y divide-border text-sm">
					{RELEASES.map((release) => (
						<li key={release} className="px-3 py-2">
							{release}
						</li>
					))}
				</ul>
			</ScrollShadow>
			<ScrollShadow orientation="horizontal" size={40} aria-label="Months">
				<ul className="flex gap-2 pb-2 text-sm">
					{MONTHS.map((month) => (
						<li key={month} className="rounded-md bg-secondary px-3 py-2 text-secondary-foreground">
							{month}
						</li>
					))}
				</ul>
			</ScrollShadow>
		</div>
	);
}
