import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";
import { cn } from "../../lib/utils.js";
import type { Role } from "../types.js";

const messageVariants = cva(
	[
		"w-full min-w-0 space-y-2 break-words px-4 py-3 text-sm",
		"transition-colors duration-[var(--duration-normal,200ms)] ease-out",
	].join(" "),
	{
		variants: {
			role: {
				// The edge is what shows in the dark themes, where the tint is close to the
				// assistant's card. A stronger tint makes the text too faint in a theme with gray
				// text, such as `ollama`. Links lose their color because it is too faint on the tint.
				user: "bg-primary/[0.04] text-foreground ring-1 ring-inset ring-primary/25 [&_a]:text-foreground",
				assistant: "bg-card text-card-foreground",
				system: "bg-muted text-muted-foreground italic",
				tool: "bg-accent/15 text-accent-foreground border-l-2 border-accent",
			},
		},
		defaultVariants: {
			role: "assistant",
		},
	},
);

/**
 * Single chat message row. Renders content with role-specific styling and a
 * `data-role` attribute so consumers can target arbitrary roles via CSS.
 *
 * Headless: accepts any `children`. Pair with `Markdown` + `CodeBlock` for
 * assistant turns, with `ToolCall` for agent steps, or with plain strings,
 * whose line breaks are kept. Blocks stack; pass
 * `className="flex gap-3 space-y-0"` to put an avatar beside the content.
 *
 * @example
 * <Message role="user">What's the weather?</Message>
 * @example
 * <Message role="assistant">
 *   <Markdown>{streamingText}</Markdown>
 *   <ToolCall name="getWeather" state="result" args={...} result={...} />
 * </Message>
 */
export interface MessageProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "role">,
		VariantProps<typeof messageVariants> {
	/** Speaker — drives variant styling and the `data-role` attribute. */
	role: Role;
	children: React.ReactNode;
}

/**
 * Renders a chat-message row scoped to one speaker.
 * @param props - role + content
 * @returns A styled div tagged with `data-role={role}`
 */
function Message({ role, className, children, ...props }: MessageProps) {
	return (
		<div
			data-role={role}
			className={cn(messageVariants({ role }), typeof children === "string" && "whitespace-pre-wrap", className)}
			{...props}
		>
			{children}
		</div>
	);
}

export { Message, messageVariants };
