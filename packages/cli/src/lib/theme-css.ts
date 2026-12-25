/** Which token block of a stylesheet: `:root` or `.dark`. */
export type ThemeMode = "light" | "dark";

/**
 * Selector of each block. Native stylesheets write `.dark:root`, so light must
 * not match that one, and dark must accept it. The body runs to the first `}`:
 * token values hold no braces, and the closing brace may be indented.
 */
const BLOCK: Readonly<Record<ThemeMode, string>> = {
	light: String.raw`(?<!\.dark):root`,
	dark: String.raw`\.dark(?::root)?`,
};

/** Every block of a mode, split into selector with brace, body and closing brace. */
function blockPattern(mode: ThemeMode): RegExp {
	return new RegExp(String.raw`(${BLOCK[mode]}\s*\{)([^}]*)(\})`, "g");
}

/** Matches one declaration of a custom property: name and colon, value, end. */
function declarationPattern(key: string): RegExp {
	const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(String.raw`(?<![\w-])(--${escaped}\s*:\s*)([^;]*?)(\s*(?:;|$))`, "g");
}

/**
 * The bodies of every block of one mode, in file order.
 * @param css - Stylesheet text
 * @param mode - Which blocks to read
 * @returns The text between the braces of each block
 */
export function themeBlocks(css: string, mode: ThemeMode): string[] {
	return Array.from(css.matchAll(blockPattern(mode)), (match) => match[2] ?? "");
}

/**
 * Change the body of one block, the first that declares `key`.
 * @param css - Stylesheet text
 * @param mode - Which block to change
 * @param key - A token name without `--`
 * @param edit - Returns the new body
 * @returns The new stylesheet, or null when no block of that mode declares the key
 */
function editBlockDeclaring(css: string, mode: ThemeMode, key: string, edit: (body: string) => string): string | null {
	let done = false;
	const next = css.replace(blockPattern(mode), (whole: string, open: string, body: string, close: string) => {
		if (done || !declarationPattern(key).test(body)) return whole;
		done = true;
		return `${open}${edit(body)}${close}`;
	});
	return done ? next : null;
}

/** Replace the value of `key` in a block body. */
function setValue(body: string, key: string, value: string): string {
	return body.replace(declarationPattern(key), (_: string, name: string, _old: string, end: string) => `${name}${value}${end}`);
}

/**
 * Set one token in the block that declares it.
 * @param css - Stylesheet text
 * @param mode - Which block to change
 * @param key - Token name without `--`
 * @param value - The new value
 * @returns The new stylesheet, or null when the token isn't declared there
 */
export function setThemeToken(css: string, mode: ThemeMode, key: string, value: string): string | null {
	return editBlockDeclaring(css, mode, key, (body) => setValue(body, key, value));
}

/**
 * Put a theme's tokens in a block. Tokens already there get the new value,
 * missing ones are added at the end, and every other declaration stays.
 * @param css - Stylesheet text
 * @param mode - Which block to change
 * @param tokens - Token name without `--` to value
 * @returns The new stylesheet, or null when there is no block of that mode
 */
export function mergeThemeTokens(css: string, mode: ThemeMode, tokens: Readonly<Record<string, string>>): string | null {
	const merge = (body: string): string => {
		let next = body;
		const missing: string[] = [];
		const indent = /^([ \t]*)--/m.exec(body)?.[1] ?? "  ";
		for (const [key, value] of Object.entries(tokens)) {
			if (declarationPattern(key).test(next)) next = setValue(next, key, value);
			else missing.push(`${indent}--${key}: ${value};`);
		}
		if (missing.length === 0) return next;
		const content = next.trimEnd();
		const closing = next.slice(content.length) || "\n";
		const separator = content === "" || /[;/]$/.test(content) ? "" : ";";
		return `${content}${separator}\n${missing.join("\n")}${closing}`;
	};
	// A file can hold a second `:root` of the user's own, so prefer the one
	// that carries the theme.
	const themed = editBlockDeclaring(css, mode, "background", merge);
	if (themed !== null) return themed;
	let done = false;
	const next = css.replace(blockPattern(mode), (whole: string, open: string, body: string, close: string) => {
		if (done) return whole;
		done = true;
		return `${open}${merge(body)}${close}`;
	});
	return done ? next : null;
}
