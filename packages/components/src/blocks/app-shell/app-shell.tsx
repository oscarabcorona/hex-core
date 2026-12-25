"use client";

import * as React from "react";
import {
	Sheet,
	SheetContent,
	SheetTitle,
	SheetTrigger,
} from "../../components/sheet/sheet.js";
import { cn } from "../../lib/utils.js";
import { isInsideLink } from "../_shared/mobile-menu.js";

/** Props for {@link AppShell}. */
export interface AppShellProps {
	/** Sidebar content — typically an `<AppSidebarNav>`. Fixed on ≥lg, a drawer on mobile. */
	sidebar: React.ReactNode;
	/** Top-bar content (breadcrumbs, search, account menu) shown right of the mobile menu button. */
	header?: React.ReactNode;
	/** Main page content. */
	children: React.ReactNode;
	/** Additional classes applied to the root wrapper. */
	className?: string;
}

/** Decorative hamburger glyph. `aria-hidden` — the button carries the label. */
function MenuGlyph() {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="size-5">
			<path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
		</svg>
	);
}

/**
 * Application layout frame: a fixed left sidebar on ≥lg, a sticky top bar, and
 * a scrollable main region. On mobile the sidebar collapses behind a menu
 * button and opens as a modal drawer. Client Component (owns the
 * drawer state). Theme-driven; pass your own nav and header content.
 */
export function AppShell({ sidebar, header, children, className }: AppShellProps) {
	const [open, setOpen] = React.useState(false);

	// The drawer is hidden from lg up, but left open it would still block the page.
	React.useEffect(() => {
		if (!open) return;
		const wide = window.matchMedia("(min-width: 64rem)");
		const close = () => {
			if (wide.matches) setOpen(false);
		};
		wide.addEventListener("change", close);
		return () => wide.removeEventListener("change", close);
	}, [open]);

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<div className={cn("min-h-screen bg-background", className)}>
				{/* Mobile drawer. Its close button sits beside the panel, clear of the sidebar's own content. */}
				<SheetContent
					side="left"
					aria-describedby={undefined}
					className="w-64 overflow-visible border-border bg-card p-0 lg:hidden [&>button]:left-full [&>button]:right-auto [&>button]:top-2 [&>button]:ml-2 [&>button]:p-2"
					onClick={(event) => {
						if (isInsideLink(event.target)) setOpen(false);
					}}
				>
					<SheetTitle className="sr-only">Menu</SheetTitle>
					<div className="flex h-full flex-col overflow-y-auto">{sidebar}</div>
				</SheetContent>

				{/* Desktop sidebar */}
				<aside className="hidden border-r border-border bg-card lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
					{sidebar}
				</aside>

				<div className="lg:pl-64">
					<header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
						<SheetTrigger
							className="inline-flex items-center justify-center rounded-md p-2 text-foreground transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:hidden"
							aria-label="Open menu"
						>
							<MenuGlyph />
						</SheetTrigger>
						<div className="flex flex-1 items-center justify-between gap-4">{header}</div>
					</header>
					<main className="p-4 sm:p-6 lg:p-8">{children}</main>
				</div>
			</div>
		</Sheet>
	);
}
