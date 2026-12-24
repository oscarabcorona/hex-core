"use client";

import { RadioCard, RadioCardGroup } from "@hex-core/components";

/**
 * RadioCard demo: a two-column plan picker with prices and a disabled card.
 * @returns The demo
 */
export function RadioCardDemo() {
	return (
		<RadioCardGroup aria-label="Plan" defaultValue="pro" className="w-full max-w-xl sm:grid-cols-2">
			<RadioCard value="free" title="Free" description="For side projects and trying things out.">
				<span className="text-sm font-medium">$0</span>
			</RadioCard>
			<RadioCard value="pro" title="Pro" description="For small teams that ship every week.">
				<span className="text-sm font-medium">$20 a month</span>
			</RadioCard>
			<RadioCard
				value="business"
				title="Business"
				description="Roles, audit log and priority support."
				icon={
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="M4 21V5l8-3 8 3v16M9 21v-5h6v5M9 9h.01M15 9h.01M9 13h.01M15 13h.01" />
					</svg>
				}
			>
				<span className="text-sm font-medium">$80 a month</span>
			</RadioCard>
			<RadioCard value="legacy" title="Legacy" description="Closed to new customers." disabled />
		</RadioCardGroup>
	);
}
