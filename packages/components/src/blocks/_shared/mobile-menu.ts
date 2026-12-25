"use client";

/*
 * Behavior of the menus that blocks show on small screens.
 * Internal: each block ships its own copy, and the package exports none of it.
 */

import * as React from "react";

/**
 * Whether an event came from a link, so a menu can close once one is chosen.
 * Client-side routing keeps the header mounted, and the menu would stay open.
 * @param target - The event's target
 * @returns True for a link or anything inside one
 */
export function isInsideLink(target: EventTarget): boolean {
	return target instanceof Element && target.closest("a[href]") !== null;
}

/**
 * State of a menu panel under a header: closes on Escape and after a link.
 * @returns The open state, and the props for the menu button and the panel
 */
export function useMobileMenu() {
	const [open, setOpen] = React.useState(false);
	const buttonRef = React.useRef<HTMLButtonElement>(null);
	const panelId = React.useId();

	React.useEffect(() => {
		if (!open) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			// Already handled, for example by a popup opened from the menu.
			if (event.key !== "Escape" || event.defaultPrevented) return;
			setOpen(false);
			buttonRef.current?.focus();
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [open]);

	return {
		open,
		buttonProps: {
			ref: buttonRef,
			"aria-expanded": open,
			"aria-controls": panelId,
			"aria-label": open ? "Close menu" : "Open menu",
			onClick: () => setOpen((value) => !value),
		},
		panelProps: {
			id: panelId,
			onClick: (event: React.MouseEvent) => {
				if (isInsideLink(event.target)) setOpen(false);
			},
		},
	};
}
