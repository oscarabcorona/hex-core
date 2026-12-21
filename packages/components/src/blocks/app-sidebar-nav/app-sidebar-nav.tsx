import * as React from "react";
import { cn } from "../../lib/utils.js";

/** A single navigation link in {@link AppSidebarNav}. */
export interface AppNavItem {
	/** Visible label. */
	label: React.ReactNode;
	/** Destination href. */
	href: string;
	/** Optional leading icon (a `ReactNode` — no icon set is bundled). */
	icon?: React.ReactNode;
	/** Marks the current page (applies active styling + `aria-current`). */
	active?: boolean;
	/**
	 * Pages under this one, shown as a submenu that opens when one of them is
	 * active. `href` stays a link to its own page. The icon rail of a collapsed
	 * AppShell shows only that link.
	 */
	items?: ReadonlyArray<AppNavItem>;
}

/** A labelled group of nav items. */
export interface AppNavGroup {
	/** Optional group heading, e.g. "Workspace". */
	title?: React.ReactNode;
	/** The links in this group. */
	items: ReadonlyArray<AppNavItem>;
}

/** Props for {@link AppSidebarNav}. */
export interface AppSidebarNavProps {
	/** Brand block (logo + product name) pinned to the top. */
	brand?: React.ReactNode;
	/** Navigation groups, rendered top to bottom in a scroll region. */
	groups: ReadonlyArray<AppNavGroup>;
	/** Footer block pinned to the bottom (account menu / sign-out). */
	footer?: React.ReactNode;
	/** Additional classes applied to the root `<div>`. */
	className?: string;
}

const rowClass =
	"flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all duration-[var(--duration-normal,200ms)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&_svg]:size-4 [&_svg]:flex-none";

const stateClass = (active: boolean | undefined) =>
	active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground";

/*
 * AppShell marks itself `data-sidebar="collapsed"` when the desktop sidebar is
 * an icon rail. Reading that in CSS keeps this block a Server Component. The
 * `lg:` prefix leaves the mobile drawer, which always shows labels, alone.
 */
const railLabel = "lg:group-data-[sidebar=collapsed]/app-shell:sr-only";
const railHidden = "lg:group-data-[sidebar=collapsed]/app-shell:hidden";
const railRow = "lg:group-data-[sidebar=collapsed]/app-shell:justify-center";

/** One linked row. `className` comes last, so it can override the state colors. */
function NavLink({ item, childActive, className }: { item: AppNavItem; childActive?: boolean; className?: string }) {
	return (
		<a
			href={item.href}
			title={typeof item.label === "string" ? item.label : undefined}
			aria-current={item.active ? "page" : childActive ? "true" : undefined}
			className={cn(rowClass, railRow, stateClass(item.active), className)}
		>
			{item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
			<span className={railLabel}>{item.label}</span>
		</a>
	);
}

/**
 * A linked row with a disclosure button for the pages under it. Link and
 * button are separate, so the parent's own page stays reachable. The icon rail
 * keeps only the link, highlighted while a page under it is open.
 */
function NavSubmenu({ item, items }: { item: AppNavItem; items: ReadonlyArray<AppNavItem> }) {
	const childActive = items.some((child) => child.active);
	return (
		<div className="relative">
			<NavLink
				item={item}
				childActive={childActive}
				className={cn(
					"pr-11 lg:group-data-[sidebar=collapsed]/app-shell:px-3",
					childActive &&
						"lg:group-data-[sidebar=collapsed]/app-shell:bg-muted lg:group-data-[sidebar=collapsed]/app-shell:text-foreground",
				)}
			/>
			<details open={childActive || item.active} className={cn("group/submenu", railHidden)}>
				<summary className="absolute right-1 top-1.5 flex size-7 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground transition-all duration-[var(--duration-normal,200ms)] ease-out hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
					<span className="sr-only">{item.label}</span>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
						className="size-4 transition-transform duration-[var(--duration-normal,200ms)] ease-out group-open/submenu:rotate-90"
					>
						<path d="m9 6 6 6-6 6" />
					</svg>
				</summary>
				<ul className="ml-5 mt-1 flex flex-col gap-1 border-l border-border pl-2">
					{items.map((child, index) => (
						<li key={index}>
							<NavLink item={child} />
						</li>
					))}
				</ul>
			</details>
		</div>
	);
}

/**
 * Sidebar navigation for {@link AppShell}: a pinned brand, a scrollable list of
 * grouped links with active states and submenus, and a pinned footer. In a
 * collapsed AppShell it shows icons only. Presentational and
 * theme-driven; drop it into the AppShell `sidebar` slot.
 */
export function AppSidebarNav({ brand, groups, footer, className }: AppSidebarNavProps) {
	return (
		<div className={cn("flex h-full flex-col", className)}>
			{brand ? (
				<div className="flex h-16 flex-none items-center border-b border-border px-4">
					{/* Clips the name in the icon rail and keeps a 2rem logo mark. */}
					<div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">{brand}</div>
				</div>
			) : null}

			<nav className="flex-1 overflow-y-auto px-3 py-4">
				{groups.map((group, groupIndex) => (
					<div key={groupIndex} className={cn(groupIndex > 0 && "mt-6")}>
						{group.title ? (
							<p
								className={cn(
									"px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground",
									railLabel,
								)}
							>
								{group.title}
							</p>
						) : null}
						<ul className="flex flex-col gap-1">
							{group.items.map((item, itemIndex) => (
								<li key={itemIndex}>
									{item.items && item.items.length > 0 ? (
										<NavSubmenu item={item} items={item.items} />
									) : (
										<NavLink item={item} />
									)}
								</li>
							))}
						</ul>
					</div>
				))}
			</nav>

			{footer ? <div className={cn("flex-none border-t border-border p-3", railHidden)}>{footer}</div> : null}
		</div>
	);
}
