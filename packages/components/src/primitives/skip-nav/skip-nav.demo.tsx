import { SkipNavLink, SkipNavTarget } from "@hex-core/components";

/**
 * SkipNav demo: the link is pinned visible here so its focused look can be seen.
 * @returns The demo.
 */
export function SkipNavDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-4">
			<SkipNavLink targetId="skip-nav-demo" className="static translate-y-0 self-start">
				Skip to main content
			</SkipNavLink>
			<nav aria-label="Demo" className="flex gap-4 border-b border-border pb-3 text-sm">
				<a href="#skip-nav-demo">Products</a>
				<a href="#skip-nav-demo">Pricing</a>
				<a href="#skip-nav-demo">Docs</a>
			</nav>
			<SkipNavTarget id="skip-nav-demo" className="text-sm text-muted-foreground">
				Main content starts here. On a real page the link shows only while it has keyboard focus.
			</SkipNavTarget>
		</div>
	);
}
