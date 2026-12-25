import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { detectPackageManager, filterMissingDeps, findOutOfRangeDeps, installArgv, installCommand } from "../src/lib/package-manager.js";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-pm-test-"));
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("detectPackageManager", () => {
	it("detects pnpm from pnpm-lock.yaml", () => {
		fs.writeFileSync(path.join(tmpDir, "pnpm-lock.yaml"), "");
		expect(detectPackageManager(tmpDir)).toBe("pnpm");
	});

	it("detects yarn from yarn.lock", () => {
		fs.writeFileSync(path.join(tmpDir, "yarn.lock"), "");
		expect(detectPackageManager(tmpDir)).toBe("yarn");
	});

	it("detects bun from bun.lockb", () => {
		fs.writeFileSync(path.join(tmpDir, "bun.lockb"), "");
		expect(detectPackageManager(tmpDir)).toBe("bun");
	});

	it("detects bun from bun.lock (newer text format)", () => {
		fs.writeFileSync(path.join(tmpDir, "bun.lock"), "");
		expect(detectPackageManager(tmpDir)).toBe("bun");
	});

	it("detects npm from package-lock.json", () => {
		fs.writeFileSync(path.join(tmpDir, "package-lock.json"), "{}");
		expect(detectPackageManager(tmpDir)).toBe("npm");
	});

	it("falls back to npm when no lockfile exists", () => {
		expect(detectPackageManager(tmpDir)).toBe("npm");
	});

	it("respects the documented precedence (pnpm > yarn > bun > npm)", () => {
		fs.writeFileSync(path.join(tmpDir, "pnpm-lock.yaml"), "");
		fs.writeFileSync(path.join(tmpDir, "package-lock.json"), "{}");
		expect(detectPackageManager(tmpDir)).toBe("pnpm");
	});
});

describe("filterMissingDeps", () => {
	it("returns all candidates when package.json is absent", () => {
		expect(filterMissingDeps(tmpDir, ["clsx", "@radix-ui/react-dialog"])).toEqual([
			"clsx",
			"@radix-ui/react-dialog",
		]);
	});

	it("filters out deps already in dependencies", () => {
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ dependencies: { clsx: "^2" } }),
		);
		expect(filterMissingDeps(tmpDir, ["clsx", "tailwind-merge"])).toEqual(["tailwind-merge"]);
	});

	it("filters out deps already in devDependencies", () => {
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ devDependencies: { "tailwind-merge": "^2" } }),
		);
		expect(filterMissingDeps(tmpDir, ["clsx", "tailwind-merge"])).toEqual(["clsx"]);
	});

	it("handles scoped package names", () => {
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ dependencies: { "@radix-ui/react-dialog": "^1" } }),
		);
		expect(filterMissingDeps(tmpDir, ["@radix-ui/react-dialog", "@radix-ui/react-popover"])).toEqual([
			"@radix-ui/react-popover",
		]);
	});

	it("returns all candidates on malformed package.json", () => {
		fs.writeFileSync(path.join(tmpDir, "package.json"), "{ broken");
		expect(filterMissingDeps(tmpDir, ["clsx"])).toEqual(["clsx"]);
	});

	it("returns an empty array when every dep is present", () => {
		fs.writeFileSync(
			path.join(tmpDir, "package.json"),
			JSON.stringify({ dependencies: { clsx: "*", "tailwind-merge": "*" } }),
		);
		expect(filterMissingDeps(tmpDir, ["clsx", "tailwind-merge"])).toEqual([]);
	});
});

describe("installArgv", () => {
	it("uses 'add' for pnpm/yarn/bun and 'install' for npm", () => {
		expect(installArgv("pnpm", ["clsx"])).toEqual(["add", "clsx"]);
		expect(installArgv("yarn", ["clsx"])).toEqual(["add", "clsx"]);
		expect(installArgv("bun", ["clsx"])).toEqual(["add", "clsx"]);
		expect(installArgv("npm", ["clsx"])).toEqual(["install", "clsx"]);
	});

	it("passes through every package spec verbatim", () => {
		expect(installArgv("pnpm", ["clsx", "@radix-ui/react-dialog", "tailwind-merge"])).toEqual([
			"add",
			"clsx",
			"@radix-ui/react-dialog",
			"tailwind-merge",
		]);
	});
});

describe("findOutOfRangeDeps", () => {
	const declare = (name: string, range: string) =>
		fs.writeFileSync(path.join(tmpDir, "package.json"), JSON.stringify({ dependencies: { [name]: range } }));
	const install = (name: string, version: string) => {
		const dir = path.join(tmpDir, "node_modules", name);
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ version }));
	};

	it("reports an installed minor the component can't use", () => {
		declare("@base-ui/react", "^1.0.0");
		install("@base-ui/react", "1.9.0");
		expect(findOutOfRangeDeps(tmpDir, ["@base-ui/react@~1.10.0"])).toEqual([
			{ name: "@base-ui/react", required: "~1.10.0", installed: "1.9.0" },
		]);
	});

	it("trusts the installed version over a loose range", () => {
		declare("@base-ui/react", "^1.0.0");
		install("@base-ui/react", "1.10.3");
		expect(findOutOfRangeDeps(tmpDir, ["@base-ui/react@~1.10.0"])).toEqual([]);
	});

	it("falls back to the declared range when nothing is installed", () => {
		declare("@base-ui/react", "^1.0.0");
		expect(findOutOfRangeDeps(tmpDir, ["@base-ui/react@~1.10.0"])).toHaveLength(1);
	});

	it.each([
		["~1.10.0", "1.11.0", true],
		["~1.10.0", "1.10.9", false],
		["^3.4.0", "3.9.1", false],
		["^3.4.0", "4.0.0", true],
		["^0.2.1", "0.3.0", true],
		[">=1.2.0", "7.0.0", false],
		["^3 || ^4", "2.0.0", false],
		["*", "2.0.0", false],
	])("needs %s, has %s: reported is %s", (required, version, reported) => {
		declare("pkg", "*");
		install("pkg", version);
		expect(findOutOfRangeDeps(tmpDir, [`pkg@${required}`])).toHaveLength(reported ? 1 : 0);
	});

	it("ignores packages the project doesn't have, and specs without a range", () => {
		declare("clsx", "^1.0.0");
		expect(findOutOfRangeDeps(tmpDir, ["clsx", "@base-ui/react@~1.10.0"])).toEqual([]);
	});
});

describe("detectPackageManager in a monorepo", () => {
	const nested = () => {
		const dir = path.join(tmpDir, "apps/web");
		fs.mkdirSync(dir, { recursive: true });
		return dir;
	};

	it("finds the workspace lockfile above the package", () => {
		fs.writeFileSync(path.join(tmpDir, "pnpm-lock.yaml"), "");
		fs.writeFileSync(path.join(tmpDir, "pnpm-workspace.yaml"), "");
		expect(detectPackageManager(nested())).toBe("pnpm");
	});

	it("finds a lockfile at the repository root", () => {
		fs.writeFileSync(path.join(tmpDir, "yarn.lock"), "");
		fs.mkdirSync(path.join(tmpDir, ".git"));
		expect(detectPackageManager(nested())).toBe("yarn");
	});

	it("does not look above the repository", () => {
		fs.writeFileSync(path.join(tmpDir, "pnpm-lock.yaml"), "");
		fs.writeFileSync(path.join(tmpDir, "pnpm-workspace.yaml"), "");
		fs.mkdirSync(path.join(nested(), ".git"));
		expect(detectPackageManager(nested())).toBe("npm");
	});

	it("ignores a stray lockfile above a project that is in no repository", () => {
		fs.writeFileSync(path.join(tmpDir, "yarn.lock"), "");
		expect(detectPackageManager(nested())).toBe("npm");
	});
});

describe("installCommand", () => {
	it("quotes ranges, which a shell would split or redirect", () => {
		expect(installCommand("npm", ["clsx", "@ai-sdk/react@^3.0.0 || ^4.0.0"])).toBe(
			'npm install clsx "@ai-sdk/react@^3.0.0 || ^4.0.0"',
		);
		expect(installCommand("pnpm", ["tailwindcss@^4"], true)).toBe('pnpm add -D "tailwindcss@^4"');
	});
});
