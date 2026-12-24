import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { screen } from "@testing-library/react-native";
import fg from "fast-glob";
import type { ComponentType } from "react";
import { explore, mount, unmount } from "./explore.js";
import { force, reached } from "./jsx-runtime.js";
import { ignoresDisabled, LAWS } from "./laws.js";
import { read, startDevice } from "./screen.js";

const ROOT = path.resolve(__dirname, "../..");
const ITEMS = path.resolve(ROOT, "../../registry/items");
const LIMIT = Number(process.env.PROOF_STEPS ?? 600);
const ONLY = process.env.PROOF_ONLY?.split(",");

/** The parts of a registry item read here. */
interface Item {
	name: string;
	props: { name: string; type: string; enumValues?: string[] }[];
}

/** One choice for every on/off and fixed-choice option. */
type OptionSet = Readonly<Record<string, string | boolean>>;

/** Options that belong to a part, not to the component the item is named after. */
const PART: Readonly<Record<string, string>> = {};

const items = readdirSync(ITEMS)
	.filter((file) => file.startsWith("native-") && (!ONLY || ONLY.includes(file.replace(".json", ""))))
	.sort()
	.map((file): Item => JSON.parse(readFileSync(path.join(ITEMS, file), "utf8")));

/**
 * Every combination of an item's finite options.
 * @param item - The registry item
 * @returns All combinations, none repeated
 */
function everyOptionSet({ props }: Item): OptionSet[] {
	let sets: OptionSet[] = [{}];
	for (const { name, type, enumValues = [] } of props) {
		const choices = type === "boolean" ? [false, true] : type === "enum" ? enumValues : [];
		if (choices.length > 0) sets = sets.flatMap((set) => choices.map((choice) => ({ ...set, [name]: choice })));
	}
	return sets;
}

/**
 * Whether a module's export can be rendered.
 * @param value - The export
 * @returns True for a component
 */
function isComponent(value: unknown): value is ComponentType {
	return typeof value === "function";
}

/**
 * Load an item's component and its demo.
 * @param name - Catalog name, such as `native-button`
 * @returns The component the item is named after, and the demo
 */
function load(name: string): { main: unknown; Demo: ComponentType } {
	const slug = name.replace("native-", "");
	const pascal = slug.replace(/(^|-)(\w)/g, (_all, _dash, letter: string) => letter.toUpperCase());
	const [file] = fg.sync(`src/*/${slug}/${slug}.demo.tsx`, { cwd: ROOT, absolute: true });
	if (!file) throw new Error(`${name} has no demo`);
	const Demo: unknown = jest.requireActual<Record<string, unknown>>(file)[`${pascal}Demo`];
	const main: unknown = jest.requireActual<Record<string, unknown>>(file.replace(".demo.tsx", ".tsx"))[PART[name] ?? pascal];
	if (!isComponent(Demo) || !isComponent(main)) throw new Error(`${name} has no ${pascal} or ${pascal}Demo`);
	return { main, Demo };
}

/**
 * Add a line to the report, if one was asked for.
 * @param line - What was covered
 */
function record(line: object): void {
	if (process.env.PROOF_REPORT) appendFileSync(process.env.PROOF_REPORT, `${JSON.stringify(line)}\n`);
}

startDevice();

describe.each(items)("$name", (item) => {
	it("is sound with every combination of options", async () => {
		const { main, Demo } = load(item.name);
		const sets = everyOptionSet(item);
		const faults: string[] = [];
		let actions = 0;
		const looks = new Map<string, string>();
		for (const set of sets) {
			const label = JSON.stringify(set);
			force(main, set);
			await mount(Demo);
			if (!reached()) faults.push(`${label}: the demo never uses the component`);
			const look = JSON.stringify(screen.toJSON());
			looks.set(label, look);
			const left = await unmount();
			if (left) faults.push(`${label}: left behind ${left}`);
			force(main, set);
			await mount(Demo);
			if (JSON.stringify(screen.toJSON()) !== look) faults.push(`${label}: renders differently the second time`);
			await unmount();
			// Then every single action, with these options on.
			force(main, set);
			const forced = "checked" in set || "open" in set;
			const { broken, steps } = await explore(Demo, { steps: LIMIT, depth: 1, laws: LAWS.filter(({ own }) => !own || !forced) });
			actions += steps;
			faults.push(...broken.map((breach) => `${label}: ${JSON.stringify(breach)}`));
		}
		force(null, {});
		// An option none of whose values ever changes the first render is listed, not failed.
		const silent = item.props
			.filter(({ name, type }) => (type === "boolean" || type === "enum") && sets.length > 1 && sets.every((set) => {
				const others = sets.filter((other) => Object.keys(set).every((key) => key === name || other[key] === set[key]));
				return new Set(others.map((other) => looks.get(JSON.stringify(other)))).size === 1;
			}))
			.map(({ name }) => name);
		expect(faults).toEqual([]);
		record({ component: item.name, kind: "options", cases: sets.length, actions, silent });
	});

	const canBeOff = item.props.some(({ name, type }) => name === "disabled" && type === "boolean");
	(canBeOff ? it : it.skip)("is off in every state when disabled", async () => {
		const { main, Demo } = load(item.name);
		force(main, { disabled: false });
		await mount(Demo);
		const on = read();
		await unmount();
		force(main, { disabled: true });
		await mount(Demo);
		const fault = ignoresDisabled(on, read());
		await unmount();
		// What says it is unavailable must then do nothing, which is one of the laws.
		const { states, steps, complete, depth, broken } = await explore(Demo, { steps: LIMIT });
		force(null, {});
		expect(fault).toBeNull();
		expect(broken).toEqual([]);
		record({ component: item.name, kind: "off", option: "disabled", states, cases: steps, ...(complete ? {} : { depth }) });
	});

	it("obeys every law in every state", async () => {
		force(null, {});
		const { states, steps, complete, depth, broken } = await explore(load(item.name).Demo, { steps: LIMIT });
		expect(broken).toEqual([]);
		record({ component: item.name, kind: "states", states, cases: steps, ...(complete ? {} : { depth }) });
	});
});

it("covers every native item in the catalog", () => {
	if (!ONLY) expect(items).toHaveLength(fg.sync("src/*/*/*.schema.ts", { cwd: ROOT }).length);
});
