"use client";

import { CheckboxCard } from "@hex-core/components";

/**
 * CheckboxCard demo: cards with an icon, extra content, and disabled.
 * @returns The demo
 */
export function CheckboxCardDemo() {
	return (
		<div role="group" aria-label="Add-ons" className="grid w-full max-w-md gap-3">
			<CheckboxCard
				name="addons"
				value="backups"
				defaultChecked
				title="Daily backups"
				description="Keep 30 days of history and restore in one click."
				icon={
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="M12 8v4l3 2M3.05 11a9 9 0 1 1 .5 4M3 20v-5h5" />
					</svg>
				}
			>
				<span className="text-sm font-medium">$5 a month</span>
			</CheckboxCard>
			<CheckboxCard
				name="addons"
				value="logs"
				title="Log retention"
				description="Search the last 90 days of logs."
				icon={
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="M4 6h16M4 12h16M4 18h10" />
					</svg>
				}
			>
				<span className="text-sm font-medium">$8 a month</span>
			</CheckboxCard>
			<CheckboxCard
				name="addons"
				value="sso"
				title="Single sign-on"
				description="Available on the Enterprise plan."
				disabled
			/>
		</div>
	);
}
