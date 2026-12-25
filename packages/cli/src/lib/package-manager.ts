import * as fs from "node:fs";
import * as path from "node:path";

export type PackageManager = "pnpm" | "yarn" | "bun" | "npm";

interface PackageJson {
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

/** Lockfiles by manager. If a folder holds several, the earliest wins. */
const LOCKFILES: ReadonlyArray<readonly [file: string, manager: PackageManager]> = [
	["pnpm-lock.yaml", "pnpm"],
	["yarn.lock", "yarn"],
	["bun.lockb", "bun"],
	["bun.lock", "bun"],
	["package-lock.json", "npm"],
];

/**
 * Whether a folder is the root of a pnpm, npm, yarn or bun workspace.
 * @param dir - Absolute folder path
 * @returns True when it declares workspaces
 */
function isWorkspaceRoot(dir: string): boolean {
	if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return true;
	try {
		const pkg: unknown = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf-8"));
		return typeof pkg === "object" && pkg !== null && "workspaces" in pkg;
	} catch {
		return false;
	}
}

/**
 * Detect the project's package manager from the nearest lockfile. A workspace
 * keeps it at its root, so this walks up, but no further than the repository.
 * A lockfile above the project counts only inside a repository or a workspace
 * root, so a stray one in the home folder is ignored.
 * @param cwd - Project root
 * @returns The package manager, npm when there is no lockfile
 */
export function detectPackageManager(cwd: string = process.cwd()): PackageManager {
	const start = path.resolve(cwd);
	const dirs = [start];
	for (let dir = start; dir !== path.dirname(dir) && !fs.existsSync(path.join(dir, ".git")); ) {
		dir = path.dirname(dir);
		dirs.push(dir);
	}
	const inRepository = fs.existsSync(path.join(dirs[dirs.length - 1] ?? start, ".git"));
	for (const dir of dirs) {
		const found = LOCKFILES.find(([file]) => fs.existsSync(path.join(dir, file)));
		if (found && (dir === start || inRepository || isWorkspaceRoot(dir))) return found[1];
	}
	return "npm";
}

/**
 * Split an npm specifier into its package name.
 * @param spec - An npm specifier, with or without a range
 * @returns The package name alone
 * @example
 * `packageNameOf("@scope/pkg@^1.2.3")` → `"@scope/pkg"`
 */
export function packageNameOf(spec: string): string {
	// A scoped name keeps its leading `@`; the range separator is the LAST `@`
	// when one appears after the first character. `@scope/pkg` → `@scope/pkg`,
	// `@scope/pkg@^1.2.3` → `@scope/pkg`, `pkg@^1` → `pkg`.
	const at = spec.lastIndexOf("@");
	return at > 0 ? spec.slice(0, at) : spec;
}

/**
 * The major version a range asks for, when it states one unambiguously.
 * @param range - An npm range such as `^3.4.0`, `~4.1`, `>=0.78.0`, `19.2.5`
 * @returns The major number, or null for a range with no single major
 */
function majorOf(range: string): number | null {
	const match = /^[\^~]?v?(\d+)\./.exec(range.trim()) ?? /^[\^~]?v?(\d+)$/.exec(range.trim());
	if (!match) return null;
	const major = Number(match[1]);
	return Number.isFinite(major) ? major : null;
}

/** One dependency the project already has at an incompatible major. */
export interface DependencyConflict {
	/** Package name. */
	name: string;
	/** The major this project needs, as the candidate spec states it. */
	required: string;
	/** What the consumer's package.json currently declares. */
	installed: string;
}

/**
 * Find candidates the project already declares at a DIFFERENT major.
 *
 * {@link filterMissingDeps} compares on the package name, so an installed
 * `tailwindcss@^4` counts as satisfying a required `tailwindcss@^3.4.0` and
 * is dropped from the install list. That is right — silently majoring a
 * project down is worse — but it must not be silent: NativeWind 4 cannot
 * load a Tailwind v4 config, and the result was an unstyled app with a
 * clean `hex init`.
 * @param cwd - Project root
 * @param candidates - The specs the command wants to install
 * @returns One entry per candidate whose declared major differs
 */
export function findConflictingDeps(cwd: string, candidates: string[]): DependencyConflict[] {
	const pkgPath = path.join(cwd, "package.json");
	if (!fs.existsSync(pkgPath)) return [];
	let pkg: PackageJson;
	try {
		pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as PackageJson;
	} catch {
		return [];
	}
	const declared = { ...pkg.dependencies, ...pkg.devDependencies };
	const conflicts: DependencyConflict[] = [];
	for (const spec of candidates) {
		const name = packageNameOf(spec);
		if (name === spec) continue; // no range requested, nothing to conflict with
		const installed = declared[name];
		if (installed === undefined) continue;
		const wanted = majorOf(spec.slice(name.length + 1));
		const have = majorOf(installed);
		if (wanted === null || have === null || wanted === have) continue;
		conflicts.push({ name, required: spec.slice(name.length + 1), installed });
	}
	return conflicts;
}

/** Major, minor and patch. */
type Version = readonly [number, number, number];

/**
 * Read the first version in a range or version string.
 * @param text - `~1.10.0`, `^3.4`, `1.9.2`
 * @returns The version with missing parts as 0, or null when there is none
 */
function parseVersion(text: string): Version | null {
	const match = /^(?:[\^~]|>=)?\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:[-+][\w.-]+)?$/.exec(text.trim());
	if (!match) return null;
	return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

/**
 * Whether a version is inside a simple range (`^`, `~`, `>=` or exact).
 * @param version - The version to test
 * @param range - The range to test it against
 * @returns True or false, or null for a range this doesn't understand
 */
function inRange(version: Version, range: string): boolean | null {
	const min = parseVersion(range);
	if (!min) return null;
	const order = version[0] - min[0] || version[1] - min[1] || version[2] - min[2];
	const operator = range.trim();
	if (operator.startsWith(">=")) return order >= 0;
	if (operator.startsWith("~")) return order >= 0 && version[0] === min[0] && version[1] === min[1];
	if (operator.startsWith("^")) {
		// `^0.2.1` allows only 0.2.x, and `^0.0.3` only 0.0.3.
		const locked = min[0] > 0 ? 1 : min[1] > 0 ? 2 : 3;
		return order >= 0 && version.slice(0, locked).every((part, index) => part === min[index]);
	}
	return order === 0;
}

/**
 * The version of a package that is really installed. It walks up from the
 * project, since a workspace may hoist the package to its root.
 * @param cwd - Project root
 * @param name - Package name
 * @returns The installed version, or null when it isn't installed
 */
function installedVersion(cwd: string, name: string): string | null {
	for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
		try {
			const pkg: unknown = JSON.parse(
				fs.readFileSync(path.join(dir, "node_modules", name, "package.json"), "utf-8"),
			);
			if (typeof pkg === "object" && pkg !== null && "version" in pkg && typeof pkg.version === "string") {
				return pkg.version;
			}
		} catch {
			// Not here: try the parent.
		}
		if (dir === path.dirname(dir)) return null;
	}
}

/**
 * Find candidates the project already has at a version outside the range the
 * component needs. {@link filterMissingDeps} skips them by name, so the
 * component would import something its installed version may not have.
 *
 * It checks the installed version, or the lowest version `package.json`
 * allows when nothing is installed. Ranges it can't read are left out.
 * @param cwd - Project root
 * @param candidates - The specs the command wants to install
 * @returns One entry per candidate that is present but doesn't fit
 */
export function findOutOfRangeDeps(cwd: string, candidates: string[]): DependencyConflict[] {
	let pkg: PackageJson;
	try {
		pkg = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf-8"));
	} catch {
		return [];
	}
	const declared = { ...pkg.dependencies, ...pkg.devDependencies };
	const outOfRange: DependencyConflict[] = [];
	for (const spec of candidates) {
		const name = packageNameOf(spec);
		if (name === spec || declared[name] === undefined) continue;
		const required = spec.slice(name.length + 1);
		const installed = installedVersion(cwd, name) ?? declared[name];
		const version = parseVersion(installed);
		if (version && inRange(version, required) === false) outOfRange.push({ name, required, installed });
	}
	return outOfRange;
}

/**
 * Return only the npm specifiers that are NOT already declared in the
 * consumer's `package.json` (in either `dependencies` or `devDependencies`).
 * Avoids re-running the install command when nothing actually needs to land.
 * @param cwd - Project root
 * @param candidates - The specs the command wants to install
 * @returns The subset not already declared, by package name
 */
export function filterMissingDeps(cwd: string, candidates: string[]): string[] {
	const pkgPath = path.join(cwd, "package.json");
	if (!fs.existsSync(pkgPath)) return [...candidates];
	let pkg: PackageJson;
	try {
		pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as PackageJson;
	} catch {
		return [...candidates];
	}
	const known = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
	// Compare on the package NAME, not the whole spec. Most registry items list
	// unversioned specs (`clsx`), but the native peer list carries ranges
	// (`tailwindcss@^3.4.0`) — and a literal lookup never matched those, so a
	// project already on Tailwind v4 was handed `pnpm add tailwindcss@^3.4.0`
	// and silently majored down on every init.
	return candidates.filter((spec) => !known.has(packageNameOf(spec)));
}

/**
 * Build the install argv for a given package manager. Caller invokes
 * `spawn(pm, args)` — kept separate from the spawn so it's trivially
 * mockable in tests.
 */
export function installArgv(pm: PackageManager, packages: string[]): string[] {
	switch (pm) {
		case "pnpm":
			return ["add", ...packages];
		case "yarn":
			return ["add", ...packages];
		case "bun":
			return ["add", ...packages];
		case "npm":
			return ["install", ...packages];
	}
}

/**
 * The install command to show the user, ready to paste into a shell. Specs
 * with a range are quoted: `||`, `>` and `^` mean something to a shell.
 * @param pm - The project's package manager
 * @param packages - The specs to install
 * @param dev - Whether they are dev dependencies
 * @returns For example `npm install clsx "zod@^4.0.0"`
 */
export function installCommand(pm: PackageManager, packages: string[], dev = false): string {
	const quoted = packages.map((spec) => (/^[\w@./-]+$/.test(spec) ? spec : `"${spec}"`));
	return [pm, ...installArgv(pm, dev ? ["-D", ...quoted] : quoted)].join(" ");
}
