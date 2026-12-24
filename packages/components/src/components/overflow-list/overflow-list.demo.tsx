"use client";

import { Button, OverflowList, Tag } from "@hex-core/components";

const LABELS = ["Design", "Research", "Accessibility", "Mobile", "Billing", "Security", "Docs"];
const ACTIONS = ["Reply", "Forward", "Archive", "Label", "Move", "Print"];

/**
 * OverflowList demo: tags at two widths and a row of actions.
 * @returns Three fixed-width rows.
 */
export function OverflowListDemo() {
	return (
		<div className="grid w-full grid-cols-1 gap-6">
			{[
				{ id: "ol-wide", name: "Labels, wide row", width: "w-[28rem]" },
				{ id: "ol-narrow", name: "Labels, narrow row", width: "w-56" },
			].map(({ id, name, width }) => (
				<div key={id} className={`grid max-w-full grid-cols-1 gap-1.5 ${width}`}>
					<span id={id} className="text-sm font-medium">
						{name}
					</span>
					<OverflowList aria-labelledby={id} className="rounded-md border p-2">
						{LABELS.map((label) => (
							<Tag key={label} variant="secondary">
								{label}
							</Tag>
						))}
					</OverflowList>
				</div>
			))}
			<div className="grid w-80 max-w-full grid-cols-1 gap-1.5">
				<span id="ol-actions" className="text-sm font-medium">
					Message actions
				</span>
				<OverflowList aria-labelledby="ol-actions">
					{ACTIONS.map((action) => (
						<Button key={action} variant="outline" size="sm">
							{action}
						</Button>
					))}
				</OverflowList>
			</div>
		</div>
	);
}
