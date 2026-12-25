import { loadRegistry, loadRegistryItem, type RegistryItem } from "@hex-core/payload";
import { isComponentItem } from "@hex-core/registry";

/**
 * The catalog every tool reads from, loaded once at module scope.
 *
 * Shared rather than per-tool: `loadRegistry()` walks and parses the whole
 * committed `registry/`, and nineteen tools each doing that at startup
 * would be nineteen times the work for one identical result.
 *
 * HTML + Tailwind items (`html-*`) are left out: they are installed with
 * `hex add` only, and every tool here describes React components an agent
 * imports.
 */
const fullRegistry = loadRegistry();
export const registry = { ...fullRegistry, items: fullRegistry.items.filter(isComponentItem) };

/**
 * Load one item by name, under the same rule as {@link registry}: an HTML
 * item is reported as not found, so no tool can describe one as a component.
 * Tools must use this rather than `loadRegistryItem`.
 * @param name - The registry item name
 * @returns The item, or null when there is none of that name
 */
export function loadItem(name: string): RegistryItem | null {
	const item = loadRegistryItem(name);
	return item !== null && isComponentItem(item) ? item : null;
}

/**
 * Longest brief a tool accepts. The answer repeats the brief several times,
 * so without a limit a pasted document comes back multiplied.
 */
export const MAX_BRIEF_LENGTH = 20_000;

/**
 * Normalize a thrown value into tool-response text.
 *
 * Used by the agent-builder tools so a missing/invalid catalog graph, an
 * unknown theme, and a catalog defect all surface the same shape
 * (`isError: true` plus the message) instead of three different ones.
 * @param err - The thrown value
 * @returns Human-readable error text
 */
export function toolErrorText(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}
