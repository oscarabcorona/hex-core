"use client";

import * as React from "react";
import { BottomNav, BottomNavAction, BottomNavItem } from "@hex-core/components";

/**
 * Stroke icon drawn from one path.
 * @returns An svg.
 */
function Icon({ d }: { d: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={d} />
		</svg>
	);
}

const PLACES = [
	{ label: "Home", d: "M3 11l9-8 9 8M5 9.5V21h14V9.5" },
	{ label: "Search", d: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5" },
	{ label: "Inbox", d: "M3 13l3-9h12l3 9v7H3zM3 13h5l2 3h4l2-3h5", badge: { count: 3, label: "3 unread" } },
	{ label: "Notifications", d: "M6 9a6 6 0 0 1 12 0c0 7 2 8 2 8H4s2-1 2-8M10 21h4", badge: { label: "New" } },
];

/**
 * BottomNav demo: a bar with a main button, drawn in the flow. In an app,
 * leave out `position` and `hideFrom` to fix it to the foot of a phone.
 * @returns The demo.
 */
export function BottomNavDemo() {
	const [place, setPlace] = React.useState("Home");
	const items = PLACES.map(({ label, d, badge }) => (
		<BottomNavItem
			key={label}
			icon={<Icon d={d} />}
			label={label}
			badge={badge}
			current={place === label}
			onClick={() => setPlace(label)}
		/>
	));
	return (
		<div className="w-full max-w-sm overflow-hidden rounded-lg border">
			<div className="flex h-40 items-center justify-center text-sm text-muted-foreground">{place}</div>
			<BottomNav aria-label="Example places" position="static" hideFrom="never">
				{items.slice(0, 2)}
				<BottomNavAction icon={<Icon d="M12 5v14M5 12h14" />} label="Create" />
				{items.slice(2)}
			</BottomNav>
		</div>
	);
}
