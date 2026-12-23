import type { Platform } from "./schema.js";

/**
 * The prefix each platform's registry item names carry. Web items are
 * unprefixed; every other platform's items are named `<prefix><slug>` so the
 * whole catalog shares one flat namespace (`button`, `native-button`,
 * `html-button`).
 */
export const PLATFORM_SLUG_PREFIX: Readonly<Record<Platform, string>> = {
	web: "",
	native: "native-",
	html: "html-",
};

/**
 * Whether an item is a component an app imports (web or React Native),
 * rather than HTML markup to paste.
 *
 * The one rule for what stays out of the MCP tools, the catalog graph and
 * the docs' `/registry.json`: HTML items are installed with `hex add` only.
 * When a surface starts to support them, it stops calling this.
 * @param item - A registry or index item; no `platform` means web
 * @returns False for an HTML item, true for everything else
 */
export function isComponentItem(item: { platform?: string }): boolean {
	return item.platform !== "html";
}

/**
 * Map a slug onto the item name that serves it on a platform.
 * @param slug - A bare slug such as `button`, or an already-prefixed name
 * @param platform - The render target
 * @returns `button` on web, `native-button` on native, `html-button` on HTML;
 *   a name that already carries the platform's prefix passes through
 */
export function toPlatformSlug(slug: string, platform: Platform): string {
	const prefix = PLATFORM_SLUG_PREFIX[platform];
	return prefix === "" || slug.startsWith(prefix) ? slug : `${prefix}${slug}`;
}

/**
 * Strip a platform prefix to recover the bare slug.
 * @param name - A registry item name
 * @param platform - The item's platform
 * @returns The name without the platform's prefix (unchanged on web)
 */
export function fromPlatformSlug(name: string, platform: Platform): string {
	const prefix = PLATFORM_SLUG_PREFIX[platform];
	return prefix !== "" && name.startsWith(prefix) ? name.slice(prefix.length) : name;
}
