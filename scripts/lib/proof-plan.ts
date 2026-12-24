/**
 * Decides what `pnpm prove` has to run for some changed files.
 */

/** The parts of a registry item needed to see what it is made of. */
export interface PlanItem {
	name: string;
	platform?: string;
	category?: string;
	files?: { path: string }[];
	dependencies?: { internal?: string[] };
}

/** What some changed files touch. */
export interface Affected {
	/** Items whose own source changed, or a fixed sample when the proofs themselves did. */
	own: string[];
	/** Items that are built from what changed. */
	dependents: string[];
	/** Changed files that can alter any item, so no choice of items covers them. */
	everywhere: string[];
}

/** A proof written by hand for one item, besides the ones every item gets. */
interface HandProof {
	/** Test file in `packages/components/test/proofs`. */
	file: string;
	/** Start of the full names of its tests, for a file that several items share. */
	tests?: string;
}

/** Every hand-written proof, by item. A test checks that none is missing. */
export const HAND_PROOFS: Readonly<Record<string, HandProof>> = {
	button: { file: "button.test.tsx" },
	dialog: { file: "dialog.test.tsx" },
	rating: { file: "rating.test.tsx" },
	chart: { file: "chart.test.ts" },
	"color-picker": { file: "math.test.ts", tests: "color " },
	schedule: { file: "math.test.ts", tests: "schedule " },
	"overflow-list": { file: "math.test.ts", tests: "overflow list " },
	attachment: { file: "math.test.ts", tests: "labels attachment" },
	"number-formatter": { file: "math.test.ts", tests: "labels number-formatter" },
	reasoning: { file: "math.test.ts", tests: "labels reasoning and task" },
	task: { file: "math.test.ts", tests: "labels reasoning and task" },
	"audio-player": { file: "math.test.ts", tests: "labels audio-player and trace" },
	trace: { file: "math.test.ts", tests: "labels audio-player and trace" },
	funnel: { file: "math.test.ts", tests: "labels funnel and context" },
	context: { file: "math.test.ts", tests: "labels funnel and context" },
	"mask-input": { file: "math.test.ts", tests: "typed text mask-input" },
};

/** Proved when the proofs themselves change: one item for each way of proving. */
const SAMPLE = ["button", "dialog", "html-tabs", "native-select"];

/** The proofs, and what runs them. */
const HARNESS = /^(?:packages\/(?:components|native)\/(?:test\/proofs\/|vitest\.|jest\.)|vitest\.base\.|scripts\/(?:prove|lib\/proof-))/;

/** Files behind every item. */
const EVERYWHERE = /^(?:pnpm-lock\.yaml|packages\/tokens\/src\/|packages\/(?:components|motion|native)\/package\.json)/;

/** Lists, types and checks that no item renders. */
const NOT_RENDERED = /\.test\.tsx?$|(?:^|\/)(?:index|schemas|types)(?:\.generated)?\.ts$|\.d\.ts$/;

/**
 * Write a file name the way the catalog writes names.
 * @param file - Such as `useAnimate.ts` or `clip.schema.ts`
 * @returns Such as `use-animate` or `clip`
 */
function slug(file: string): string {
	return file.replace(/\..*$/, "").replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

/**
 * Find the items that some changed files touch.
 * @param files - Paths from the root of the repo
 * @param catalog - Every item
 * @returns The items, each once and in one list only
 */
export function affectedBy(files: readonly string[], catalog: readonly PlanItem[]): Affected {
	const own = new Set<string>();
	const dependents = new Set<string>();
	const everywhere: string[] = [];
	const names = new Set(catalog.map(({ name }) => name));
	/** Items that say they are built from a part, on the same platform. */
	const usersOf = (part: string, native: boolean) =>
		catalog.filter(({ platform, dependencies }) => (platform === "native") === native && dependencies?.internal?.some((path) => path === part || path.endsWith(`/${part}`))).map(({ name }) => name);

	// First, so that a limit on how many are proved never leaves them out.
	if (files.some((file) => HARNESS.test(file))) for (const name of SAMPLE) own.add(name);
	for (const file of files) {
		if (EVERYWHERE.test(file)) everywhere.push(file);
		if (NOT_RENDERED.test(file)) continue;
		// The built copy also changes when only a bundled helper did.
		const built = /^registry\/items\/(.+)\.json$/.exec(file)?.[1];
		if (built) dependents.add(built);
		const html = /^packages\/html\/src\/([^/]+)/.exec(file)?.[1];
		if (html) {
			if (names.has(`html-${html}`)) own.add(`html-${html}`);
			else for (const { name, platform } of catalog) if (platform === "html") dependents.add(name);
		}
		const [, pack = "", inside = ""] = /^packages\/(components|motion|native)\/src\/(.+)$/.exec(file) ?? [];
		if (!inside) continue;
		const native = pack === "native";
		const parts = inside.split("/");
		const base = parts.at(-1) ?? "";
		const shared = /(?:^|\/)_shared\//.test(inside) || inside.startsWith("lib/");
		if (shared) {
			const bundled = inside.replace(/^.*?_shared\//, "_shared/").replace(/\.tsx?$/, "");
			const users = inside.startsWith("lib/")
				? usersOf(inside.replace(/\.tsx?$/, ""), native)
				: catalog.filter(({ files: built = [] }) => built.some(({ path }) => path.replace(/\.tsx?$/, "").endsWith(bundled))).map(({ name }) => name);
			for (const name of users) dependents.add(name);
			// Helpers of the test page, or one that only other helpers use.
			if (users.length === 0) everywhere.push(file);
			continue;
		}
		const prefix = native ? "native-" : "";
		const found = [parts.at(-2) ?? "", slug(base)].map((name) => prefix + name).find((name) => names.has(name));
		if (found) {
			own.add(found);
			const plain = found.slice(prefix.length);
			// Most HTML items are rendered from the React one.
			if (names.has(`html-${plain}`) && !native) own.add(`html-${plain}`);
			for (const name of usersOf(plain, native)) dependents.add(name);
		}
		// The engine and the timeline are behind every motion item.
		if (pack === "motion" && !inside.startsWith("components/")) for (const { name, category } of catalog) if (category === "motion") dependents.add(name);
	}
	for (const name of own) dependents.delete(name);
	const known = (list: Iterable<string>) => [...list].filter((name) => names.has(name));
	return { own: known(own), dependents: known(dependents), everywhere };
}
