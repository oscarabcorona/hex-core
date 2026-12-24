"use client";

import {
	Button,
	ButtonGroup,
	ButtonGroupSeparator,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@hex-core/components";

/**
 * Joined buttons in a row, a split button, and a vertical group.
 * @returns The demo
 */
export function ButtonGroupDemo() {
	return (
		<div className="flex flex-wrap items-start justify-center gap-8">
			<ButtonGroup aria-label="Change period">
				<Button variant="outline">Day</Button>
				<Button variant="outline">Week</Button>
				<Button variant="outline">Month</Button>
			</ButtonGroup>
			<ButtonGroup aria-label="Merge pull request">
				<Button>Merge</Button>
				<ButtonGroupSeparator />
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button size="icon" aria-label="More merge options">
							<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<path d="m6 9 6 6 6-6" />
							</svg>
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem>Squash and merge</DropdownMenuItem>
						<DropdownMenuItem>Rebase and merge</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</ButtonGroup>
			<ButtonGroup orientation="vertical" aria-label="Zoom">
				<Button variant="outline">Zoom in</Button>
				<Button variant="outline">Zoom out</Button>
			</ButtonGroup>
		</div>
	);
}
