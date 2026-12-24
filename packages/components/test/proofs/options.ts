import type { ComponentSchemaDefinition } from "@hex-core/registry";

/** One choice for every on/off and fixed-choice option of a component. */
export type OptionSet = Readonly<Record<string, string | boolean>>;

/**
 * List every combination of a component's finite options, read from its schema.
 * @param schema - The component's schema
 * @returns All combinations, none repeated
 */
export function everyOptionSet(schema: ComponentSchemaDefinition): OptionSet[] {
	let sets: OptionSet[] = [{}];
	for (const prop of schema.props) {
		const choices =
			prop.type === "boolean" ? [false, true] : prop.type === "enum" ? (prop.enumValues ?? []) : [];
		if (choices.length === 0) continue;
		sets = sets.flatMap((set) => choices.map((choice) => ({ ...set, [prop.name]: choice })));
	}
	return sets;
}
