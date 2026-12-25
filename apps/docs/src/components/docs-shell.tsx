import type { ReactNode } from "react";
import { BrandMark } from "./brand-mark";
import { DocsHeader } from "./docs-header";
import { Sidebar } from "./sidebar";

/**
 * Docs chrome shell. Fixed sidebar on lg+ (72/80 rem), main content shifts
 * right to clear it. Mobile falls back to a single scrollable column with the
 * slide-in MobileNav triggered from the header.
 */
export function DocsShell({ children }: { children: ReactNode }) {
	return (
		<div className="h-full lg:ml-72 xl:ml-80 print:ml-0">
			<a
				href="#content"
				className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
			>
				Skip to content
			</a>
			<div className="contents print:hidden lg:pointer-events-none lg:fixed lg:inset-0 lg:z-40 lg:flex">
				<aside className="contents lg:pointer-events-auto lg:block lg:w-72 lg:overflow-y-auto lg:border-r lg:border-border/60 lg:bg-background lg:px-6 lg:pb-8 lg:pt-6 xl:w-80">
					<div className="hidden lg:mb-6 lg:flex lg:border-b lg:border-border/60 lg:pb-5">
						<BrandMark size="lg" />
					</div>
					<Sidebar className="hidden lg:block" />
				</aside>
			</div>
			<div className="relative flex h-full flex-col">
				<DocsHeader />
				<div id="content" tabIndex={-1} className="flex-auto scroll-mt-14 outline-none">
					{children}
				</div>
			</div>
		</div>
	);
}
