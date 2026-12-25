"use client";

import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import { Avatar, AvatarFallback } from "../../primitives/avatar/avatar.js";

const avatarGroupVariants = cva(
	"flex w-fit items-center *:ring-2 *:ring-background",
	{
		variants: {
			size: {
				sm: "[&>*:not(:first-child)]:-ms-1.5 *:size-7 [&_*]:text-[0.625rem]",
				md: "[&>*:not(:first-child)]:-ms-2 *:size-10",
				lg: "[&>*:not(:first-child)]:-ms-3 *:size-12",
			},
		},
		defaultVariants: { size: "md" },
	},
);

/** Props for {@link AvatarGroup}. */
export interface AvatarGroupProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "aria-label">,
		VariantProps<typeof avatarGroupVariants> {
	/** Forwarded ref onto the group. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** The avatars, passed directly rather than inside a fragment. */
	children: React.ReactNode;
	/** Who these people are, such as "Project members". Read with the total. */
	label: string;
	/** Most avatars to show; the rest become "+N". Shows all by default. */
	max?: number;
	/** Number of people when it is more than the avatars passed in. */
	total?: number;
	/** Text read for the "+N" avatar. Defaults to "N more". */
	overflowLabel?: string;
}

/**
 * Overlapping avatars, with the ones past `max` counted in a last "+N".
 * @returns A group named with its label and total, such as "Reviewers (7)".
 */
export function AvatarGroup({
	children,
	label,
	max,
	total,
	overflowLabel,
	size,
	className,
	ref,
	...props
}: AvatarGroupProps) {
	const avatars = React.Children.toArray(children);
	const shown = max === undefined ? avatars : avatars.slice(0, Math.max(0, max));
	const people = Math.max(total ?? 0, avatars.length);
	const hidden = people - shown.length;
	return (
		<div
			ref={ref}
			role="group"
			aria-label={`${label} (${people})`}
			className={cn(avatarGroupVariants({ size }), className)}
			{...props}
		>
			{shown}
			{hidden > 0 ? (
				<Avatar>
					<AvatarFallback>
						<span aria-hidden="true">+{hidden}</span>
						<span className="sr-only">{overflowLabel ?? `${hidden} more`}</span>
					</AvatarFallback>
				</Avatar>
			) : null}
		</div>
	);
}
