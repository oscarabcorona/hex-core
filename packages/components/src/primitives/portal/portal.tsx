"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/** Where a {@link Portal} renders: an element, a ref to one, or `null` to wait for one. */
export type PortalContainer = HTMLElement | React.RefObject<HTMLElement | null> | null;

/** Props for {@link Portal}. */
export interface PortalProps {
	/** Content to render in the container. */
	children?: React.ReactNode;
	/**
	 * Element, or ref to an element, to render into. Defaults to
	 * `document.body`. `null` renders nothing until an element is given.
	 */
	container?: PortalContainer;
	/** Render the children in place instead of moving them. */
	disabled?: boolean;
}

/**
 * Renders children into `document.body`, or a container you choose, to escape
 * clipping and stacking contexts. React context and events still follow the
 * React tree.
 *
 * Nothing is rendered on the server or in the first client pass, so hydration
 * always matches. Portaled content does not inherit CSS from where it was
 * written: set `dir` on `<html>` for right-to-left pages.
 * @returns The portaled children, or `null` until the container is known.
 */
function Portal({ children, container, disabled = false }: PortalProps) {
	const [target, setTarget] = React.useState<HTMLElement | null>(null);

	// Refs of later siblings are not attached yet when layout effects run, so
	// the container is read in a passive effect.
	React.useEffect(() => {
		if (container === undefined) setTarget(document.body);
		else if (container !== null && "current" in container) setTarget(container.current);
		else setTarget(container);
	}, [container]);

	if (disabled) return <>{children}</>;
	return target ? createPortal(children, target) : null;
}

export { Portal };
