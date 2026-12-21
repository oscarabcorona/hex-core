/**
 * Find the npm packages a registry item's files import. Shared by the registry
 * build, which declares them, and the schema gate, which checks they are
 * declared.
 */
import * as ts from "typescript";

interface SourceFileLike {
	path: string;
	content: string;
	type: string;
}

/**
 * Reduce an import path or a pinned dependency to its package name:
 * `@radix-ui/react-slot@^1` and `@radix-ui/react-slot/x` are one package.
 * @param spec - Import specifier or dependency string
 * @returns The bare package name
 */
export function packageName(spec: string): string {
	const parts = spec.split("/");
	const name = spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
	const at = name.lastIndexOf("@");
	return at > 0 ? name.slice(0, at) : name;
}

/**
 * List the modules a source file loads when it runs. Uses the TypeScript
 * parser, so import examples in comments and strings do not count, and leaves
 * out type-only imports, which are erased.
 * @param source - TypeScript or TSX source
 * @returns Import specifiers in source order
 */
export function runtimeImports(source: string): string[] {
	const file = ts.createSourceFile("item.tsx", source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
	const found = new Set<string>();
	const visit = (node: ts.Node): void => {
		if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier)) {
			found.add(node.moduleSpecifier.text);
		} else if (
			ts.isExportDeclaration(node) &&
			!node.isTypeOnly &&
			node.moduleSpecifier &&
			ts.isStringLiteral(node.moduleSpecifier)
		) {
			found.add(node.moduleSpecifier.text);
		} else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
			const [target] = node.arguments;
			if (target && ts.isStringLiteral(target)) found.add(target.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(file);
	return [...found];
}

/**
 * Collect the npm packages an installed item needs. Every item carries every
 * `lib/` file, so a lib file counts only when a component file reaches it.
 * @param files - The item's emitted files
 * @returns Sorted package names
 */
export function collectNpmImports(files: readonly SourceFileLike[]): string[] {
	const libs = new Map(files.filter((f) => f.type === "lib").map((f) => [f.path.replace(/\.tsx?$/, ""), f]));
	const queue = files.filter((f) => f.type !== "lib");
	const seen = new Set<SourceFileLike>(queue);
	const names = new Set<string>();
	for (const file of queue) {
		for (const spec of runtimeImports(file.content)) {
			if (!spec.startsWith(".")) {
				names.add(packageName(spec));
				continue;
			}
			// "../../lib/utils.js" from a component, "./utils.js" from another lib file.
			const base = spec.replace(/\.js$/, "").split("/").pop() ?? "";
			const lib = spec.includes("/lib/") || file.type === "lib" ? libs.get(`lib/${base}`) : undefined;
			if (lib && !seen.has(lib)) {
				seen.add(lib);
				queue.push(lib);
			}
		}
	}
	return [...names].sort();
}
