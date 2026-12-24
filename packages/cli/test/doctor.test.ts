import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Check, runDoctor } from "../src/commands/doctor.js";
import { _resetAliasCacheForTests } from "../src/lib/resolve-alias.js";

let tmpDir: string;

beforeEach(() => {
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-doctor-test-"));
	_resetAliasCacheForTests();
});

afterEach(() => {
	fs.rmSync(tmpDir, { recursive: true, force: true });
	_resetAliasCacheForTests();
});

function findCheck(checks: Check[], pattern: RegExp): Check | undefined {
	return checks.find((c) => pattern.test(c.name));
}

function writePkg(pkg: Record<string, unknown>) {
	fs.writeFileSync(path.join(tmpDir, "package.json"), JSON.stringify(pkg, null, 2));
}

function writeFile(rel: string, content: string) {
	const p = path.join(tmpDir, rel);
	fs.mkdirSync(path.dirname(p), { recursive: true });
	fs.writeFileSync(p, content);
}

describe("doctor", () => {
	it("reports a fully missing project as failures across the board", async () => {
		writePkg({ name: "scratch" });
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /hex\.config\.json/)?.status).toBe("fail");
		expect(findCheck(checks, /tailwindcss/)?.status).toBe("fail");
		expect(findCheck(checks, /globals\.css/)?.status).toBe("fail");
	});

	it("passes a fully-configured v4 project", async () => {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			},
		});
		writeFile("hex.config.json", JSON.stringify({ aliases: { lib: "@/lib", components: "@/components" } }));
		writeFile("app/globals.css", `@import "tailwindcss";\n@theme { --color-background: hsl(0 0% 100%); }\n`);
		writeFile("lib/utils.ts", `export const cn = (...x: unknown[]) => x.join(" ");`);

		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /hex\.config\.json/)?.status).toBe("pass");
		expect(findCheck(checks, /tailwindcss v4/)?.status).toBe("pass");
		expect(findCheck(checks, /globals\.css/)?.status).toBe("pass");
		expect(findCheck(checks, /^clsx$/)?.status).toBe("pass");
		expect(findCheck(checks, /^tw-animate-css$/)?.status).toBe("pass");
		expect(findCheck(checks, /utils$/)?.status).toBe("pass");
	});

	it("flags a v4 project running v3 globals.css as a fail", async () => {
		writePkg({ dependencies: { tailwindcss: "^4" } });
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n");
		const checks = await runDoctor(tmpDir);
		const cssCheck = findCheck(checks, /globals\.css/);
		expect(cssCheck?.status).toBe("fail");
		expect(cssCheck?.hint).toMatch(/v3 syntax but tailwindcss is v4/);
	});

	it("flags a v3 project running v4 globals.css as a fail", async () => {
		writePkg({ dependencies: { tailwindcss: "^3" } });
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", `@import "tailwindcss";\n@theme { }\n`);
		const checks = await runDoctor(tmpDir);
		const cssCheck = findCheck(checks, /globals\.css/);
		expect(cssCheck?.status).toBe("fail");
		expect(cssCheck?.hint).toMatch(/v4 syntax but tailwindcss is v3/);
	});

	it("v3 project: reports missing tailwind.config.ts as fail", async () => {
		writePkg({ dependencies: { tailwindcss: "^3" } });
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", "@tailwind base;\n");
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /tailwind\.config\.ts/)?.status).toBe("fail");
	});

	it("v3 project: warns when tailwind.config.ts lacks the animate plugin", async () => {
		writePkg({ dependencies: { tailwindcss: "^3" } });
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", "@tailwind base;\n");
		writeFile("tailwind.config.ts", "export default { plugins: [] }");
		const checks = await runDoctor(tmpDir);
		const cfg = findCheck(checks, /tailwind\.config\.ts/);
		expect(cfg?.status).toBe("warn");
		expect(cfg?.hint).toMatch(/tailwindcss-animate/);
	});

	it("flags missing radix peer deps inferred from installed component sources", async () => {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
				// Note: @radix-ui/react-dialog NOT installed
			},
		});
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", `@import "tailwindcss";\n`);
		writeFile(
			"components/ui/dialog.tsx",
			`import * as DialogPrimitive from "@radix-ui/react-dialog";\nexport const x = DialogPrimitive;\n`,
		);
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /@radix-ui\/react-dialog/)?.status).toBe("fail");
	});

	it("warns when components live at <cwd>/components but src/ layout exists", async () => {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			},
		});
		writeFile("hex.config.json", JSON.stringify({ aliases: { lib: "@/lib", components: "@/components" } }));
		writeFile("src/app/globals.css", `@import "tailwindcss";\n`);
		// Components ended up in the wrong place — at <cwd>/components instead of src/components.
		writeFile("components/ui/button.tsx", "export const x = 1;");

		const checks = await runDoctor(tmpDir);
		const drift = checks.find((c) => /aliases match/.test(c.name));
		expect(drift?.status).toBe("warn");
		expect(drift?.hint).toMatch(/mv components\/ui src\/components\/ui/);
	});

	it("passes the alias-consistency check when layout matches the resolved alias", async () => {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			},
		});
		writeFile("hex.config.json", JSON.stringify({ aliases: { lib: "@/lib", components: "@/components" } }));
		writeFile("src/app/globals.css", `@import "tailwindcss";\n`);
		writeFile("src/components/ui/button.tsx", "export const x = 1;");

		const checks = await runDoctor(tmpDir);
		const drift = checks.find((c) => /aliases match/.test(c.name));
		expect(drift?.status).toBe("pass");
	});

	it("detects radix deps from src/components/ui too (--src-dir layout)", async () => {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				"@radix-ui/react-popover": "^1",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			},
		});
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", `@import "tailwindcss";\n`);
		writeFile(
			"src/components/ui/popover.tsx",
			`import * as PopoverPrimitive from "@radix-ui/react-popover";\n`,
		);
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /@radix-ui\/react-popover/)?.status).toBe("pass");
	});
});

describe("doctor --layout", () => {
	function v4Pkg(): void {
		writePkg({
			dependencies: {
				tailwindcss: "^4",
				clsx: "^2",
				"tailwind-merge": "^2",
				"class-variance-authority": "^0.7",
				"tw-animate-css": "^1",
			},
		});
		writeFile("hex.config.json", "{}");
		writeFile("app/globals.css", `@import "tailwindcss";\n`);
	}

	it("is silent (no layout findings) when --layout is not passed", async () => {
		v4Pkg();
		writeFile(
			"src/app/page.tsx",
			"export default function Page(){return <div className='space-y-8'><p>a</p><p className='space-y-8'>b</p><p className='space-y-8'>c</p></div>}",
		);
		const checks = await runDoctor(tmpDir);
		expect(checks.find((c) => c.status === "info" && /space-y/.test(c.name))).toBeUndefined();
	});

	it("flags installed-but-unused components when no source imports them", async () => {
		v4Pkg();
		writeFile("components/ui/card.tsx", "export function Card(){return null}");
		writeFile("src/app/page.tsx", "export default function Page(){return <div/>}");
		const checks = await runDoctor(tmpDir, { layout: true });
		const unused = checks.find((c) => c.status === "info" && /installed but unused: card/.test(c.name));
		expect(unused).toBeDefined();
		expect(unused?.hint).toMatch(/<Card>/);
	});

	it("does NOT flag installed-but-unused when a JSX usage is found", async () => {
		v4Pkg();
		writeFile("components/ui/card.tsx", "export function Card(){return null}");
		writeFile("src/app/page.tsx", "import {Card} from '@/components/ui/card';export default function Page(){return <Card/>}");
		const checks = await runDoctor(tmpDir, { layout: true });
		expect(checks.find((c) => /installed but unused: card/.test(c.name))).toBeUndefined();
	});

	it("emits a hand-rolled finding for space-y-* repeated 3+ times in a file", async () => {
		v4Pkg();
		writeFile(
			"src/app/page.tsx",
			`export default function Page(){\n  return <div className="space-y-8"><p className="space-y-4"/><p className="space-y-2"/></div>\n}`,
		);
		const checks = await runDoctor(tmpDir, { layout: true });
		const stack = checks.find((c) => c.status === "info" && /space-y/.test(c.name));
		expect(stack).toBeDefined();
		expect(stack?.hint).toMatch(/<Stack/);
	});

	it("emits a hand-rolled finding for breakpoint grid-cols-* variants", async () => {
		v4Pkg();
		writeFile(
			"src/app/page.tsx",
			`export default function Page(){return <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3"/>}`,
		);
		const checks = await runDoctor(tmpDir, { layout: true });
		const grid = checks.find((c) => c.status === "info" && /grid/.test(c.name));
		expect(grid).toBeDefined();
		expect(grid?.hint).toMatch(/<Grid/);
	});

	it("emits a hand-rolled finding for dashed empty-state divs", async () => {
		v4Pkg();
		writeFile(
			"src/app/empty.tsx",
			`export default function E(){return <div className="border-dashed flex flex-col"/>}`,
		);
		const checks = await runDoctor(tmpDir, { layout: true });
		const empty = checks.find((c) => c.status === "info" && /dashed empty/.test(c.name));
		expect(empty).toBeDefined();
		expect(empty?.hint).toMatch(/<Empty>/);
	});
});

describe("doctor — native projects", () => {
	/**
	 * A minimally correct Expo + NativeWind project, matching what
	 * `hex init --platform native` writes.
	 */
	function nativeProject() {
		writePkg({
			dependencies: {
				expo: "^57.0.0",
				"react-native": "0.86.3",
				nativewind: "^4.2.6",
				"react-native-safe-area-context": "^5.7.0",
				clsx: "^2.1.1",
				"tailwind-merge": "^3.6.0",
				"class-variance-authority": "^0.7.1",
			},
			devDependencies: { tailwindcss: "^3.4.0" },
		});
		writeFile("global.css", "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n");
		writeFile("tailwind.config.js", `module.exports = { presets: [require("nativewind/preset")] };`);
		writeFile("hex.config.json", JSON.stringify({ platform: "native" }));
		writeFile("lib/utils.ts", "export function cn(){}");
	}

	// The whole point of the platform split: these checks are web-shaped, and
	// running them against a correct Expo app reported it as broken.
	it("does not run the web-only checks on a native project", async () => {
		nativeProject();
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /tw-animate-css|tailwindcss-animate/)).toBeUndefined();
		expect(findCheck(checks, /matches Tailwind v4/)).toBeUndefined();
		expect(checks.filter((c) => c.status === "fail")).toHaveLength(0);
	});

	it("fails when global.css is missing", async () => {
		nativeProject();
		fs.rmSync(path.join(tmpDir, "global.css"));
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /global\.css/)?.status).toBe("fail");
	});

	// React Native resolves no var() chain, so a copied-in web stylesheet
	// leaves every colour falling back silently.
	it("fails when global.css carries var() token references", async () => {
		nativeProject();
		writeFile("global.css", "@tailwind base;\n:root { --primary: var(--brand); }\n");
		expect(findCheck(await runDoctor(tmpDir), /literal/)?.status).toBe("fail");
	});

	it("fails when the NativeWind preset is missing from the Tailwind config", async () => {
		nativeProject();
		writeFile("tailwind.config.js", "module.exports = { content: [] };");
		expect(findCheck(await runDoctor(tmpDir), /NativeWind preset/)?.status).toBe("fail");
	});

	it("warns when overlays are installed but no PortalHost is mounted", async () => {
		nativeProject();
		writeFile("components/ui/dialog.tsx", "export function Dialog(){return null}");
		expect(findCheck(await runDoctor(tmpDir), /PortalHost/)?.status).toBe("warn");
	});

	it("passes the PortalHost check once one is mounted", async () => {
		nativeProject();
		writeFile("components/ui/dialog.tsx", "export function Dialog(){return null}");
		writeFile("app/_layout.tsx", `import { PortalHost } from "@rn-primitives/portal";`);
		expect(findCheck(await runDoctor(tmpDir), /PortalHost/)?.status).toBe("pass");
	});

	it("checks @rn-primitives deps instead of @radix-ui ones", async () => {
		nativeProject();
		writeFile("components/ui/dialog.tsx", `import * as D from "@rn-primitives/dialog";`);
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /@rn-primitives\/dialog/)?.status).toBe("fail");
		expect(findCheck(checks, /@radix-ui/)).toBeUndefined();
	});
});

describe("doctor — catalog graph", () => {
	it("passes when the bundled registry ships a parseable graph.json", async () => {
		writePkg({ name: "scratch" });
		const checks = await runDoctor(tmpDir);
		expect(findCheck(checks, /catalog graph/)?.status).toBe("pass");
	});
});

describe("doctor — config files", () => {
	it.each([
		['{"aliases":{"components":"@/ui",}}', /./],
		['{"aliases":{"components":null}}', /"aliases\.components" must be a string/],
		["[]", /JSON object/],
	])("fails on an unusable hex.config.json: %s", async (content, reason) => {
		writePkg({ dependencies: { tailwindcss: "^4" } });
		writeFile("hex.config.json", content);
		const check = findCheck(await runDoctor(tmpDir), /hex\.config\.json/);
		expect(check?.status).toBe("fail");
		expect(check?.hint).toMatch(reason);
	});

	it.each(["tailwind.config.cjs", "tailwind.config.mjs"])("reads %s on Tailwind v3", async (file) => {
		writePkg({ dependencies: { tailwindcss: "^3" } });
		writeFile(file, 'module.exports = { plugins: [require("tailwindcss-animate")] };');
		expect(findCheck(await runDoctor(tmpDir), /tailwind\.config/)).toEqual({ name: file, status: "pass" });
	});

	it("reads tailwind.config.cjs in an ES module native project", async () => {
		writePkg({ type: "module", dependencies: { expo: "^54", tailwindcss: "^3.4.0" } });
		writeFile("tailwind.config.cjs", 'module.exports = { presets: [require("nativewind/preset")] };');
		expect(findCheck(await runDoctor(tmpDir), /tailwind\.config/)).toEqual({
			name: "tailwind.config.cjs",
			status: "pass",
		});
	});

	it("finds globals.css next to a Vite entry", async () => {
		writePkg({ dependencies: { tailwindcss: "^4", react: "^19", vite: "^8" } });
		writeFile("src/globals.css", '@import "tailwindcss";');
		expect(findCheck(await runDoctor(tmpDir), /globals\.css/)?.status).toBe("pass");
	});
});
