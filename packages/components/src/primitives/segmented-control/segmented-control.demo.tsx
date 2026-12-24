"use client";

import * as React from "react";
import { SegmentedControl, SegmentedControlItem } from "@hex-core/components";

/**
 * SegmentedControl demo: controlled range, icon-only segments, the three
 * sizes, full width, and a disabled segment.
 * @returns The demo
 */
export function SegmentedControlDemo() {
	const [range, setRange] = React.useState("week");
	return (
		<div className="grid w-full max-w-md gap-6">
			<div className="grid justify-items-start gap-2">
				<SegmentedControl aria-label="Range" value={range} onValueChange={setRange}>
					<SegmentedControlItem value="day">Day</SegmentedControlItem>
					<SegmentedControlItem value="week">Week</SegmentedControlItem>
					<SegmentedControlItem value="month">Month</SegmentedControlItem>
				</SegmentedControl>
				<p className="text-xs text-muted-foreground">Showing one {range}</p>
			</div>
			<SegmentedControl aria-label="Layout" defaultValue="list">
				<SegmentedControlItem value="list" aria-label="List">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
						<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
					</svg>
				</SegmentedControlItem>
				<SegmentedControlItem value="grid" aria-label="Grid">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
						<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
					</svg>
				</SegmentedControlItem>
			</SegmentedControl>
			<SegmentedControl aria-label="Small" size="sm" defaultValue="all">
				<SegmentedControlItem value="all">All</SegmentedControlItem>
				<SegmentedControlItem value="open">Open</SegmentedControlItem>
				<SegmentedControlItem value="closed">Closed</SegmentedControlItem>
			</SegmentedControl>
			<SegmentedControl aria-label="Billing" size="lg" fullWidth defaultValue="yearly">
				<SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
				<SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
				<SegmentedControlItem value="lifetime" disabled>
					Lifetime
				</SegmentedControlItem>
			</SegmentedControl>
		</div>
	);
}
