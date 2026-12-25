import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link VisuallyHidden}. */
export interface VisuallyHiddenProps extends React.HTMLAttributes<HTMLElement> {
	/** Element to render. Use `div` when the content is block-level, such as a heading. */
	as?: "span" | "div";
	/** Reveal the content while it, or something inside it, has keyboard focus. */
	focusable?: boolean;
	/** Ref to the rendered element. Needs React 19. */
	ref?: React.Ref<HTMLElement>;
}

/**
 * Widen the tag name, so one `ref` type can serve every allowed element.
 * @param tag - Tag to render.
 * @returns The same tag.
 */
const elementType = (tag: "span" | "div"): React.ElementType => tag;

/**
 * Hides content on screen while keeping it readable by screen readers.
 * Server-safe: it has no hooks and no handlers.
 * @example
 * ```tsx
 * <button><TrashIcon /><VisuallyHidden>Delete invoice</VisuallyHidden></button>
 * ```
 * @returns The content in a clipped, 1px box.
 */
function VisuallyHidden({
	as = "span",
	focusable = false,
	className,
	...props
}: VisuallyHiddenProps) {
	const Comp = elementType(as);
	return (
		<Comp
			{...props}
			className={cn("sr-only", focusable && "focus-within:not-sr-only", className)}
		/>
	);
}

export { VisuallyHidden };
