"use client";

import {
	FloatingActionButton,
	FloatingActionMenu,
	FloatingActionMenuItem,
} from "@hex-core/components";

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
		>
			<path d={d} />
		</svg>
	);
}

const PLUS = "M12 5v14M5 12h14";
const PENCIL = "M4 20h4L19 9l-4-4L4 16v4z";

/**
 * FloatingActionButton demo: single, extended and speed-dial buttons, placed in the flow.
 * @returns The demo.
 */
export function FloatingActionButtonDemo() {
	return (
		<div className="flex flex-wrap items-center gap-6">
			<FloatingActionButton position="static" icon={<Icon d={PENCIL} />} label="Write a note" />
			<FloatingActionButton position="static" size="sm" icon={<Icon d={PENCIL} />} label="Edit" />
			<FloatingActionButton position="static" extended icon={<Icon d={PENCIL} />} label="Compose" />
			<FloatingActionMenu position="static" icon={<Icon d={PLUS} />} label="Create">
				<FloatingActionMenuItem icon={<Icon d="M6 3h9l4 4v14H6z" />}>
					Document
				</FloatingActionMenuItem>
				<FloatingActionMenuItem icon={<Icon d="M3 6h7l2 3h9v10H3z" />}>
					Folder
				</FloatingActionMenuItem>
			</FloatingActionMenu>
		</div>
	);
}
