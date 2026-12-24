import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

/**
 * Get a function that a component keeps to itself, from its shipped source.
 * Takes along only the top-level code it uses, so nothing is copied into a test.
 * @param file - Path under `src`
 * @param name - The function
 * @returns The function itself
 * @throws When it needs something from another file
 */
export function shipped(file: string, name: string): (...args: unknown[]) => unknown {
	const source = ts.createSourceFile(file, readFileSync(fileURLToPath(new URL(`../../src/${file}`, import.meta.url)), "utf8"), ts.ScriptTarget.Latest, true);
	const declared = new Map<string, ts.Statement>();
	for (const statement of source.statements) {
		if (ts.isFunctionDeclaration(statement) && statement.name) declared.set(statement.name.text, statement);
		if (ts.isVariableStatement(statement)) {
			for (const { name: id } of statement.declarationList.declarations) if (ts.isIdentifier(id)) declared.set(id.text, statement);
		}
	}
	const needed = new Set<ts.Statement>();
	const take = (wanted: string) => {
		const statement = declared.get(wanted);
		if (!statement || needed.has(statement)) return;
		needed.add(statement);
		const visit = (node: ts.Node) => {
			if (ts.isIdentifier(node)) take(node.text);
			ts.forEachChild(node, visit);
		};
		visit(statement);
	};
	take(name);
	if (needed.size === 0) throw new Error(`${file} has no ${name}`);
	const text = source.statements.filter((statement) => needed.has(statement)).map((statement) => statement.getText().replace(/^export /, "")).join("\n");
	const { outputText } = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
	const found: unknown = new Function(`${outputText}\nreturn ${name};`)();
	if (typeof found !== "function") throw new Error(`${name} is not a function`);
	return (...args) => Reflect.apply(found, undefined, args);
}
