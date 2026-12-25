/**
 * Decides what `pnpm prove` has to run for some changed files.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The parts of a registry item needed to choose what to prove. */
export interface PlanItem {
	name: string;
	platform?: string;
	category?: string;
}

/** What some changed files touch. */
export interface Affected {
	/** Items whose own source changed, or a fixed sample when the proofs themselves did. */
	own: string[];
	/** Items that are built from what changed. */
	dependents: string[];
	/** Changed files that can alter any item, or that no item is known to use. The sample stands for these. */
	everywhere: string[];
}

/** A proof written by hand for one item, besides the ones every item gets. */
interface HandProof {
	/** Test file in `packages/components/test/proofs`. */
	file: string;
	/** Start of the full names of its tests, for a file that several items share. Vitest puts " > " between a group and a test. */
	tests?: string;
	/** How many different results it writes, when there are more than one. */
	results?: number;
}

/** Every hand-written proof, by item. A test checks that none is missing. */
export const HAND_PROOFS: Readonly<Record<string, HandProof>> = {
	button: { file: "button.test.tsx" },
	dialog: { file: "dialog.test.tsx" },
	rating: { file: "rating.test.tsx" },
	chart: { file: "chart.test.ts" },
	"color-picker": { file: "math.test.ts", tests: "color > ", results: 3 },
	schedule: { file: "math.test.ts", tests: "schedule > ", results: 5 },
	"overflow-list": { file: "math.test.ts", tests: "overflow list > " },
	attachment: { file: "math.test.ts", tests: "labels > attachment" },
	"number-formatter": { file: "math.test.ts", tests: "labels > number-formatter" },
	reasoning: { file: "math.test.ts", tests: "labels > reasoning and task" },
	task: { file: "math.test.ts", tests: "labels > reasoning and task" },
	"audio-player": { file: "math.test.ts", tests: "labels > audio-player and trace" },
	trace: { file: "math.test.ts", tests: "labels > audio-player and trace" },
	funnel: { file: "math.test.ts", tests: "labels > funnel and context" },
	context: { file: "math.test.ts", tests: "labels > funnel and context" },
	"mask-input": { file: "math.test.ts", tests: "typed text > mask-input" },
};

/** Proved when the proofs themselves or something behind every item changes: one item for each way of proving. */
const SAMPLE = ["button", "dialog", "html-tabs", "native-select"];

/** The proofs, and what runs them. */
const HARNESS = /^(?:packages\/(?:components|native)\/(?:test\/proofs\/|(?:vitest|jest|babel)\.)|vitest\.base\.|scripts\/(?:prove|lib\/proof-))/;

/** Files behind every item. */
const EVERYWHERE = /^(?:pnpm-lock\.yaml|package\.json|tsconfig\.base\.json|packages\/tokens\/src\/|packages\/(?:components|motion|native|html)\/(?:package|tsconfig)\.json)/;

/** Tests, and the lists of exports at the top of each package. */
export const NOT_RENDERED = /\.test\.tsx?$|\/src\/(?:index|schemas)(?:\.generated)?\.ts$|\.d\.ts$/;

/**
 * Write a file name the way the catalog writes names.
 * @param file - Such as `useAnimate.ts` or `clip.schema.ts`
 * @returns Such as `use-animate` or `clip`
 */
function slug(file: string): string {
	return file.replace(/\..*$/, "").replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

/**
 * Find the item that a source file belongs to.
 * @param file - Path from the root of the repo
 * @param names - Every catalog name
 * @returns The item, or undefined for a file that several share
 */
function ownerOf(file: string, names: ReadonlySet<string>): string | undefined {
	const html = /^packages\/html\/src\/([^/]+)\//.exec(file)?.[1];
	if (html) return names.has(`html-${html}`) ? `html-${html}` : undefined;
	const [, pack, inside = ""] = /^packages\/(components|motion|native)\/src\/(.+)$/.exec(file) ?? [];
	if (!pack || /(?:^|\/)(?:_shared|lib)\//.test(inside)) return undefined;
	const parts = inside.split("/");
	const base = slug(parts.at(-1) ?? "");
	const folder = parts.at(-2) ?? "";
	// Motion keeps several items in one folder, and the web has an unrelated item called `timeline`.
	const flat = pack === "motion" && !inside.startsWith("components/");
	const guesses = flat ? [`motion-${base}`, base] : pack === "native" ? [`native-${folder}`] : [folder, base];
	return guesses.find((name) => names.has(name));
}

/**
 * Find what each source file needs to run, tests aside.
 * @param repo - The root of the repo
 * @returns For each file, the files it imports, as paths from the root
 */
export function importsOf(repo: string): Map<string, Set<string>> {
	const files = ["components", "motion", "native"].flatMap((pack) => {
		const root = `packages/${pack}/src`;
		return readdirSync(path.join(repo, root), { recursive: true, encoding: "utf8" })
			.filter((file) => /\.tsx?$/.test(file) && !/\.(?:test|schema)\.tsx?$|\.d\.ts$/.test(file))
			.map((file) => `${root}/${file}`);
	});
	const text = new Map(files.map((file) => [file, readFileSync(path.join(repo, file), "utf8")]));
	/** Where each public name is written, for demos that import from the package. */
	const homes = new Map<string, Set<string>>();
	const addHome = (name: string, file: string) => homes.set(name, (homes.get(name) ?? new Set()).add(file));
	for (const [file, code] of text) {
		if (NOT_RENDERED.test(file)) continue;
		for (const [, name = ""] of code.matchAll(/^export (?:async )?(?:function|const|class) (\w+)/gm)) addHome(name, file);
		for (const [, list = ""] of code.matchAll(/^export \{([^}]*)\};/gm)) for (const name of list.split(",")) addHome(name.trim(), file);
	}
	return new Map(
		[...text].map(([file, code]) => {
			const found = new Set<string>();
			for (const [, spec = ""] of code.matchAll(/(?:from|import)\s*\(?\s*"(\.[^"]+)"/g)) {
				const target = path.posix.join(path.posix.dirname(file), spec).replace(/\.js$/, "");
				for (const end of [".ts", ".tsx"]) if (text.has(target + end)) found.add(target + end);
			}
			for (const [, list = ""] of code.matchAll(/import \{([^}]*)\} from "@hex-core\/(?:components|motion|native)(?:\/[^"]*)?"/g)) {
				for (const name of list.split(",")) for (const home of homes.get(name.trim()) ?? []) found.add(home);
			}
			return [file, found];
		}),
	);
}

/** What was read about the repo, to answer which items a file is part of. */
export interface Plan {
	/** Every item. */
	catalog: readonly PlanItem[];
	/** For each source file, the items whose component or demo needs it. */
	users: ReadonlyMap<string, ReadonlySet<string>>;
}

/**
 * Read the repo once.
 * @param repo - The root of the repo
 * @returns The catalog, and who uses each file
 */
export function readPlan(repo: string): Plan {
	const folder = path.join(repo, "registry/items");
	const catalog = existsSync(folder) ? readdirSync(folder).sort().map((file): PlanItem => JSON.parse(readFileSync(path.join(folder, file), "utf8"))) : [];
	const names = new Set(catalog.map(({ name }) => name));
	const imports = importsOf(repo);
	const users = new Map<string, Set<string>>();
	for (const start of imports.keys()) {
		const owner = ownerOf(start, names);
		if (!owner) continue;
		const seen = new Set([start]);
		for (const file of seen) {
			users.set(file, (users.get(file) ?? new Set()).add(owner));
			for (const next of imports.get(file) ?? []) seen.add(next);
		}
	}
	return { catalog, users };
}

/**
 * Find the items that some changed files touch.
 * @param files - Paths from the root of the repo
 * @param plan - What {@link readPlan} read
 * @param plan.catalog - Every item
 * @param plan.users - Who uses each file
 * @returns The items, each once and in one list only
 */
export function affectedBy(files: readonly string[], { catalog, users }: Plan): Affected {
	const own = new Set<string>();
	const dependents = new Set<string>();
	const everywhere = files.filter((file) => EVERYWHERE.test(file));
	const names = new Set(catalog.map(({ name }) => name));
	for (const file of files) {
		if (NOT_RENDERED.test(file)) continue;
		// The built copy also changes when only a bundled helper did.
		const built = /^registry\/items\/(.+)\.json$/.exec(file)?.[1];
		if (built) dependents.add(built);
		if (!/^packages\/(?:components|motion|native|html)\/src\//.test(file)) continue;
		const owner = ownerOf(file, names);
		if (owner) own.add(owner);
		// Most HTML items are rendered from the React one.
		if (owner && !owner.startsWith("html-") && names.has(`html-${owner}`)) own.add(`html-${owner}`);
		for (const name of users.get(file) ?? []) dependents.add(name);
		if (!owner && !users.has(file)) everywhere.push(file);
	}
	const known = (list: Iterable<string>) => [...list].filter((name) => names.has(name));
	// First, so that a limit on how many are proved never leaves the sample out.
	const sample = everywhere.length > 0 || files.some((file) => HARNESS.test(file)) ? SAMPLE : [];
	const first = known(new Set([...sample, ...own]));
	return { own: first, dependents: known(dependents).filter((name) => !first.includes(name)), everywhere };
}
