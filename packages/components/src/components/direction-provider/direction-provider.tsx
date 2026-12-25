"use client";

import {
	DirectionProvider as BaseDirectionProvider,
	useDirection,
} from "@base-ui/react/direction-provider";
import { DirectionProvider as RadixDirectionProvider } from "@radix-ui/react-direction";
import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Reading direction of text: left-to-right or right-to-left. */
export type ReadingDirection = "ltr" | "rtl";

/** Props for {@link DirectionProvider}. */
export interface DirectionProviderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "dir"> {
	/** Reading direction for everything inside. */
	direction: ReadingDirection;
	/** Ref to the wrapper element. Needs React 19. */
	ref?: React.Ref<HTMLDivElement>;
}

/**
 * Sets the reading direction for the components inside: their layout, through
 * a `dir` wrapper that adds no box of its own, and their arrow keys and popup
 * alignment, through context. Radix and Base UI each read their own context,
 * so both are set.
 *
 * Popups render in `document.body`, outside the wrapper. For a page that is
 * right-to-left as a whole, also set `dir="rtl"` on `<html>`.
 * @returns The children in a `display: contents` wrapper.
 */
function DirectionProvider({ direction, className, ...props }: DirectionProviderProps) {
	return (
		<BaseDirectionProvider direction={direction}>
			<RadixDirectionProvider dir={direction}>
				<div {...props} dir={direction} className={cn("contents", className)} />
			</RadixDirectionProvider>
		</BaseDirectionProvider>
	);
}

/**
 * Read the direction set by the nearest {@link DirectionProvider}.
 * @returns `"ltr"` or `"rtl"`; `"ltr"` without a provider.
 */
function useReadingDirection(): ReadingDirection {
	return useDirection();
}

export { DirectionProvider, useReadingDirection };
