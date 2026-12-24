import type { Theme } from "@hex-core/registry";

/**
 * Find a preset by slug, in the built-in themes first and then in the brand
 * catalog, which is everything `hex theme list` shows. Exits with a message
 * when there is none.
 * @param name - Preset slug
 * @returns The theme
 */
export async function requireTheme(name: string): Promise<Theme> {
	const tokens = await import("@hex-core/tokens");
	const catalog = await import("@hex-core/themes");
	const theme = tokens.getTheme(name) ?? catalog.getPremiumTheme(name);
	if (theme) return theme;
	const count = new Set([...Object.keys(tokens.themes), ...Object.keys(catalog.premiumThemes)]).size;
	console.error(`Unknown theme "${name}". Run \`hex theme list\` to see all ${count} available presets.`);
	process.exit(1);
}
