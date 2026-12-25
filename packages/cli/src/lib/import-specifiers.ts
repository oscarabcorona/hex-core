/**
 * List what a source file imports, with `from`, a bare `import`, `import()` or
 * `require()`.
 * @param source - TypeScript or JavaScript source
 * @returns The specifiers as written, in order
 */
export function importSpecifiers(source: string): string[] {
	const matches = source.matchAll(/(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g);
	return Array.from(matches, (match) => match[1] ?? "");
}
