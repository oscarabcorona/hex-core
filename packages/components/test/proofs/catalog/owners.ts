import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import type { TestProject } from "vitest/node";

const REPO = path.resolve(import.meta.dirname, "../../../../..");
const ENTRIES = ["packages/components/src/index.ts", "packages/motion/src/index.ts", "packages/motion/src/timeline/index.ts"];

/** A component that takes an option, and the option's values its type allows. */
export interface Target {
	/** The export's name. */
	name: string;
	/** Allowed values. */
	accepts: (string | boolean)[];
}

/** One finite option of an item, as its schema lists it. */
export interface Axis {
	/** The prop's name on the component. */
	prop: string;
	/** Every value the schema lists. */
	values: (string | boolean)[];
	/** The components that take it. Empty when none does. */
	targets: Target[];
}

/** The finite options of every catalog item. */
export type Owners = Record<string, Axis[]>;

/** The components each item is made of, its main one first. */
export type Parts = Record<string, string[]>;

declare module "vitest" {
	/** Values computed once and shared with every proof file. */
	export interface ProvidedContext {
		/** Result of {@link findOwners}. */
		owners: Owners;
		/** The components of each item. */
		parts: Parts;
	}
}

/** One prop of an exported component. */
interface PropInfo {
	/** False when it only comes from React's own attribute types. */
	declared: boolean;
	/** The literal values it allows. */
	literals: Set<string | boolean>;
	/** Whether it allows any string. */
	open: boolean;
}

/** An exported component. */
interface ExportInfo {
	/** Its props. */
	props: Map<string, PropInfo>;
	/** Where it is defined. */
	file: string;
}

/** Items whose component is not named after them. */
const NAMED: Readonly<Record<string, string>> = { "motion-timeline": "Timeline", presence: "AnimatePresence" };

/**
 * Read the props of every exported component with the type checker.
 * @returns The exports by name
 */
function readExports(): Map<string, ExportInfo> {
	const config = ts.readConfigFile(path.join(REPO, "packages/components/tsconfig.json"), ts.sys.readFile);
	const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, path.join(REPO, "packages/components"));
	const program = ts.createProgram(ENTRIES.map((entry) => path.join(REPO, entry)), { ...options, noEmit: true, rootDir: REPO });
	const checker = program.getTypeChecker();
	const exports = new Map<string, ExportInfo>();
	const readLiterals = (type: ts.Type, into: PropInfo): void => {
		for (const part of type.isUnion() ? type.types : [type]) {
			if (part.isStringLiteral()) into.literals.add(part.value);
			else if (part.flags & ts.TypeFlags.BooleanLiteral) into.literals.add(checker.typeToString(part) === "true");
			else if (!(part.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Object))) into.open = true;
		}
	};
	for (const entry of ENTRIES) {
		const source = program.getSourceFile(path.join(REPO, entry));
		const module = source && checker.getSymbolAtLocation(source);
		if (!source || !module) throw new Error(`No module at ${entry}`);
		for (const alias of checker.getExportsOfModule(module)) {
			const symbol = alias.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(alias) : alias;
			if (!(symbol.flags & ts.SymbolFlags.Value)) continue;
			const parameter = checker.getTypeOfSymbolAtLocation(symbol, source).getCallSignatures()[0]?.parameters[0];
			if (!parameter) continue;
			const type = checker.getTypeOfSymbolAtLocation(parameter, source);
			const props = new Map<string, PropInfo>();
			// A union has only the shared properties, so read each member.
			for (const member of type.isUnion() ? type.types : [type]) {
				for (const prop of checker.getPropertiesOfType(member)) {
					const from = prop.declarations?.[0]?.getSourceFile().fileName ?? "";
					const info = props.get(prop.name) ?? { declared: !from.includes("@types/react"), literals: new Set(), open: false };
					readLiterals(checker.getTypeOfSymbolAtLocation(prop, source), info);
					props.set(prop.name, info);
				}
			}
			exports.set(alias.name, { props, file: symbol.declarations?.[0]?.getSourceFile().fileName ?? "" });
		}
	}
	return exports;
}

/**
 * Find which exported components take each finite option in the catalog. In
 * order: the parts a schema names (`Part.prop`, or a description that starts
 * `Part:`), the item's own component, then every part that declares it.
 * @returns The options and the components, by item
 */
export function findOwners(): { owners: Owners; parts: Parts } {
	const exports = readExports();
	const byLowerCase = new Map([...exports.keys()].map((name) => [name.toLowerCase(), name]));
	const owners: Owners = {};
	const partsOf: Parts = {};
	for (const file of readdirSync(path.join(REPO, "registry/items"))) {
		const item: {
			name: string;
			platform?: string;
			props: { name: string; type: string; description: string; enumValues?: string[] }[];
		} = JSON.parse(readFileSync(path.join(REPO, "registry/items", file), "utf8"));
		if (item.platform) continue;
		const main = NAMED[item.name] ?? byLowerCase.get(item.name.replaceAll("-", "")) ?? "";
		const parts = [...exports].filter(([, info]) => info.file.includes(`/${item.name}/`));
		partsOf[item.name] = [...new Set([...(main ? [main] : []), ...parts.map(([name]) => name)])];
		owners[item.name] = item.props.flatMap((entry): Axis[] => {
			const values = entry.type === "boolean" ? [false, true] : entry.type === "enum" ? (entry.enumValues ?? []) : [];
			if (values.length === 0) return [];
			const [dotted, inner] = entry.name.includes(".") ? entry.name.split(".") : [undefined, entry.name];
			const prop = inner ?? entry.name;
			const told = (dotted ? [dotted] : (entry.description.match(/\b[A-Z]\w+(?=:|, | and | only\.|\. )/g) ?? [])).filter(
				(name) => (name === dotted || parts.some(([part]) => part === name)) && exports.get(name)?.props.has(prop),
			);
			const names =
				told.length > 0
					? told
					: exports.get(main)?.props.has(prop)
						? [main]
						: parts.filter(([, { props }]) => props.get(prop)?.declared).map(([name]) => name);
			const targets = names.map((name): Target => {
				const info = exports.get(name)?.props.get(prop);
				return { name, accepts: values.filter((value) => info?.open || info?.literals.has(value)) };
			});
			return [{ prop, values, targets }];
		});
	}
	// Not a component but the shape of a prop, so a stand-in passes it on.
	for (const axis of owners.transition ?? []) axis.targets.push({ name: "TransitionSubject", accepts: axis.values });
	return { owners, parts: partsOf };
}

/**
 * Vitest global setup: work the owners out once for all proof files.
 * @param project - The test project
 */
export default function setup(project: TestProject): void {
	const { owners, parts } = findOwners();
	project.provide("owners", owners);
	project.provide("parts", parts);
}
