import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";

/*
 * Corners are squared on every child except the first and last. Live regions
 * (`role="status"`, as CopyButton renders beside its button) are visually
 * hidden and must not count as an end, hence the filtered `nth-child`.
 */
const buttonGroupVariants = cva(
	[
		"inline-flex w-fit max-w-full items-stretch",
		"[&>*:not([role=status])]:relative [&>*]:shrink-0",
		// Keeps the focus ring above the neighbor it overlaps.
		"[&>*:focus-visible]:z-10",
		"[&>*]:active:scale-100",
	].join(" "),
	{
		variants: {
			orientation: {
				horizontal: [
					"flex-row",
					"[&>:not(:nth-child(1_of_:not([role=status])))]:rounded-s-none",
					"[&>:not(:nth-last-child(1_of_:not([role=status])))]:rounded-e-none",
					// Two touching borders collapse into one.
					"[&>:not([role=status])+:not([role=status])]:-ms-px",
				].join(" "),
				vertical: [
					"flex-col",
					"[&>:not(:nth-child(1_of_:not([role=status])))]:rounded-t-none",
					"[&>:not(:nth-last-child(1_of_:not([role=status])))]:rounded-b-none",
					"[&>:not([role=status])+:not([role=status])]:-mt-px",
				].join(" "),
			},
		},
		defaultVariants: { orientation: "horizontal" },
	},
);

/** Props for {@link ButtonGroup}. */
export interface ButtonGroupProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof buttonGroupVariants> {
	/** Forwarded ref onto the group element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Accessible name that says what the buttons have in common. */
	"aria-label"?: string;
}

/**
 * Joins related buttons into one control. Each button stays its own Tab stop.
 * @example
 * ```tsx
 * <ButtonGroup aria-label="Text alignment">
 *   <Button variant="outline">Left</Button>
 *   <Button variant="outline">Center</Button>
 * </ButtonGroup>
 * ```
 * @returns An element with the group role.
 */
function ButtonGroup({ orientation, className, ref, ...props }: ButtonGroupProps) {
	return (
		<div
			ref={ref}
			role="group"
			data-orientation={orientation ?? "horizontal"}
			className={cn(buttonGroupVariants({ orientation }), className)}
			{...props}
		/>
	);
}

/** Props for {@link ButtonGroupSeparator}. */
export interface ButtonGroupSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Forwarded ref onto the separator element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
	/** Tone of the line: `solid` for filled buttons, `subtle` for light ones. */
	tone?: "solid" | "subtle";
}

/**
 * Thin line between two buttons that have no border of their own. It takes
 * its direction from the group and is decorative, so it is hidden from
 * assistive technology.
 * @returns A one-pixel line.
 */
function ButtonGroupSeparator({ tone = "solid", className, ref, ...props }: ButtonGroupSeparatorProps) {
	return (
		<div
			ref={ref}
			aria-hidden="true"
			className={cn(
				// The negative margin of the joined siblings would hide the line.
				"z-[1] !m-0 basis-px self-stretch",
				tone === "solid" ? "bg-background/40" : "bg-foreground/15",
				className,
			)}
			{...props}
		/>
	);
}

export { ButtonGroup, ButtonGroupSeparator };
