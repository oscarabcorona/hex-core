"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

/** Props for {@link AppShell}. */
export interface AppShellProps {
	/** Sidebar content — typically an `<AppSidebarNav>`. Fixed on ≥lg, a drawer on mobile. */
	sidebar: React.ReactNode;
	/** Top-bar content (breadcrumbs, search, account menu) shown right of the mobile menu button. */
	header?: React.ReactNode;
	/** Main page content. */
	children: React.ReactNode;
	/**
	 * Adds a header button that collapses the desktop sidebar to an icon rail.
	 * `AppSidebarNav` hides its labels by itself; give every nav item an icon.
	 */
	collapsible?: boolean;
	/** Start with the desktop sidebar collapsed, e.g. from a cookie. */
	defaultCollapsed?: boolean;
	/** Called when the desktop sidebar collapses or expands, e.g. to save it. */
	onCollapsedChange?: (collapsed: boolean) => void;
	/** Names of the icon buttons, for translation. */
	labels?: Partial<typeof DEFAULT_LABELS>;
	/** Additional classes applied to the root wrapper. */
	className?: string;
}

const DEFAULT_LABELS = {
	openMenu: "Open menu",
	closeMenu: "Close menu",
	collapse: "Collapse sidebar",
	expand: "Expand sidebar",
};

/** Decorative hamburger / close glyphs. `aria-hidden` — the button carries the label. */
function MenuGlyph({ open }: { open: boolean }) {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="size-5">
			{open ? (
				<path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
			) : (
				<path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
			)}
		</svg>
	);
}

/**
 * Application layout frame: a fixed left sidebar on ≥lg, a sticky top bar, and
 * a scrollable main region. On mobile the sidebar collapses behind a menu
 * button and slides in as an overlay drawer. Client Component (owns the
 * drawer and rail state). Theme-driven; pass your own nav and header content.
 */
export function AppShell({
	sidebar,
	header,
	children,
	collapsible = false,
	defaultCollapsed = false,
	onCollapsedChange,
	labels,
	className,
}: AppShellProps) {
	const text = { ...DEFAULT_LABELS, ...labels };
	const [open, setOpen] = React.useState(false);
	const [railed, setRailed] = React.useState(defaultCollapsed);
	const collapsed = collapsible && railed;
	const sidebarId = React.useId();
	return (
		<div
			data-sidebar={collapsed ? "collapsed" : "expanded"}
			className={cn("group/app-shell min-h-screen bg-background", className)}
		>
			{/* Mobile drawer */}
			{open ? (
				<div className="relative z-40 lg:hidden">
					<button
						type="button"
						aria-label={text.closeMenu}
						className="fixed inset-0 bg-foreground/40"
						onClick={() => setOpen(false)}
					/>
					<aside className="fixed inset-y-0 left-0 flex w-64 flex-col border-r border-border bg-card">
						{sidebar}
					</aside>
				</div>
			) : null}

			{/* Desktop sidebar */}
			<aside
				id={sidebarId}
				className={cn(
					"hidden border-r border-border bg-card transition-[width] duration-[var(--duration-normal,200ms)] ease-out lg:fixed lg:inset-y-0 lg:flex lg:flex-col",
					collapsed ? "lg:w-16" : "lg:w-64",
				)}
			>
				{sidebar}
			</aside>

			<div
				className={cn(
					"transition-[padding] duration-[var(--duration-normal,200ms)] ease-out",
					collapsed ? "lg:pl-16" : "lg:pl-64",
				)}
			>
				<header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6">
					<button
						type="button"
						className="inline-flex items-center justify-center rounded-md p-2 text-foreground transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:hidden"
						aria-label={text.openMenu}
						aria-expanded={open}
						onClick={() => setOpen(true)}
					>
						<MenuGlyph open={false} />
					</button>
					{collapsible ? (
						<button
							type="button"
							className="hidden items-center justify-center rounded-md p-2 text-muted-foreground transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:inline-flex"
							aria-label={collapsed ? text.expand : text.collapse}
							aria-expanded={!collapsed}
							aria-controls={sidebarId}
							onClick={() => {
								setRailed(!railed);
								onCollapsedChange?.(!railed);
							}}
						>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" className="size-5">
								<rect x="3" y="4" width="18" height="16" rx="2" />
								<path d="M9 4v16" />
							</svg>
						</button>
					) : null}
					<div className="flex flex-1 items-center justify-between gap-4">{header}</div>
				</header>
				<main className="p-4 sm:p-6 lg:p-8">{children}</main>
			</div>
		</div>
	);
}
