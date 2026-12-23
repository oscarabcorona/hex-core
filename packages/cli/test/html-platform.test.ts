import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addComponents } from "../src/commands/add.js";
import { initProject } from "../src/commands/init.js";
import { addRecipe } from "../src/commands/recipe.js";
import { detectFramework } from "../src/lib/detect-framework.js";
import { BUILD_CSS_SCRIPT, VITE_CONFIG } from "../src/lib/html-template.js";
import { _resetAliasCacheForTests } from "../src/lib/resolve-alias.js";
import { resolvePlatform, resolveSlugForPlatform } from "../src/lib/resolve-platform.js";

let tmpDir: string;
let originalCwd: string;
let logSpy: ReturnType<typeof vi.spyOn>;
let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	originalCwd = process.cwd();
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-html-"));
	process.chdir(tmpDir);
	_resetAliasCacheForTests();
	logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
	errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	process.chdir(originalCwd);
	fs.rmSync(tmpDir, { recursive: true, force: true });
	logSpy.mockRestore();
	errorSpy.mockRestore();
	_resetAliasCacheForTests();
});

/**
 * Write a file into the scratch project.
 * @param rel - Path relative to the project root
 * @param content - File contents
 */
function write(rel: string, content: string): void {
	fs.mkdirSync(path.dirname(path.join(tmpDir, rel)), { recursive: true });
	fs.writeFileSync(path.join(tmpDir, rel), content);
}

/**
 * Everything the command printed so far.
 * @returns The logged lines, joined
 */
function stdout(): string {
	return logSpy.mock.calls.flat().join("\n");
}

describe("HTML project detection", () => {
	it("detects a folder with index.html and no package.json", () => {
		write("index.html", "<!doctype html>");
		expect(detectFramework(tmpDir)).toMatchObject({ kind: "html", platform: "html" });
	});

	it("detects vanilla Vite as HTML", () => {
		write("index.html", "<!doctype html>");
		write("package.json", JSON.stringify({ devDependencies: { vite: "^8.0.0" } }));
		expect(detectFramework(tmpDir)).toMatchObject({ kind: "html", label: "HTML + Vite (no React)" });
	});

	it("keeps Vite + React on web", () => {
		write("index.html", "<!doctype html>");
		write("package.json", JSON.stringify({ dependencies: { react: "^19.0.0" }, devDependencies: { vite: "^8.0.0" } }));
		expect(detectFramework(tmpDir)).toMatchObject({ kind: "vite", platform: "web" });
	});

	it.each([
		["vue", "Vue"],
		["svelte", "Svelte"],
		["solid-js", "Solid"],
		["preact", "Preact"],
	])("does not take a %s project for plain HTML unless asked", (dep, name) => {
		write("index.html", "<!doctype html>");
		write("package.json", JSON.stringify({ dependencies: { [dep]: "*" }, devDependencies: { vite: "*" } }));
		expect(detectFramework(tmpDir)).toMatchObject({ platform: "web" });
		expect(detectFramework(tmpDir).label).toContain(name);
		expect(resolvePlatform(tmpDir, "html").platform).toBe("html");
	});

	it("reads platform: html from hex.config.json", () => {
		write("hex.config.json", JSON.stringify({ platform: "html" }));
		expect(resolvePlatform(tmpDir)).toMatchObject({ platform: "html", source: "config" });
	});
});

describe("resolveSlugForPlatform on HTML", () => {
	const exists = (name: string): boolean => name === "html-button";

	it("maps a bare slug to its html- item when one exists", () => {
		expect(resolveSlugForPlatform("button", "html", exists)).toEqual({ slug: "html-button", rewritten: true });
	});

	it("leaves a slug with no HTML item alone so the refusal names it", () => {
		expect(resolveSlugForPlatform("data-table", "html", exists)).toEqual({ slug: "data-table", rewritten: false });
	});
});

describe("hex add on an HTML project", () => {
	beforeEach(() => {
		write("index.html", "<!doctype html>");
		write("hex.config.json", JSON.stringify({ platform: "html", aliases: { components: "components", lib: "lib" } }));
	});

	it("installs the markup and the script under components/hex, unchanged", async () => {
		await addComponents(["dialog"], { yes: false, overwrite: false, deps: true, install: false });
		const item: { files: Array<{ path: string; content: string }> } = JSON.parse(
			fs.readFileSync(path.resolve(originalCwd, "../../registry/items/html-dialog.json"), "utf8"),
		);
		for (const file of item.files) {
			expect(fs.readFileSync(path.join(tmpDir, file.path), "utf8")).toBe(file.content);
		}
		expect(fs.existsSync(path.join(tmpDir, "components/ui"))).toBe(false);
	});

	it("prints the script tag to load the behavior", async () => {
		await addComponents(["tabs"], { yes: false, overwrite: false, deps: true, install: false });
		expect(stdout()).toContain('<script type="module" src="/components/hex/tabs.js"></script>');
	});

	it("needs no script tag for a markup-only item", async () => {
		await addComponents(["card"], { yes: false, overwrite: false, deps: true, install: false });
		expect(fs.existsSync(path.join(tmpDir, "components/hex/card.html"))).toBe(true);
		expect(stdout()).not.toContain("<script");
	});

	it("refuses a React-only item, says what to run instead and exits 1", async () => {
		const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
			throw new Error(`exit ${String(code)}`);
		});
		await expect(addComponents(["data-table"], { yes: false, overwrite: false, deps: true, install: false })).rejects.toThrow(
			"exit 1",
		);
		exitSpy.mockRestore();
		const errors = errorSpy.mock.calls.flat().join("\n");
		expect(errors).toContain('"data-table" is a web (React) component; this project is HTML');
		expect(errors).toContain("hex list --platform html");
		expect(fs.existsSync(path.join(tmpDir, "components"))).toBe(false);
	});
});

describe("hex recipe add on an HTML project", () => {
	it("refuses without suggesting the React Native recipe", async () => {
		write("hex.config.json", JSON.stringify({ platform: "html" }));
		const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
			throw new Error(`exit ${String(code)}`);
		});
		await expect(addRecipe("chatbot", { yes: true, overwrite: false })).rejects.toThrow("exit 1");
		exitSpy.mockRestore();
		const errors = errorSpy.mock.calls.flat().join("\n");
		expect(errors).toContain("hex list --platform html");
		expect(errors).not.toContain("chatbot-native");
	});
});

describe("hex init --platform html", () => {
	it("writes hex.css with Tailwind v4 and the tokens, and the HTML config", async () => {
		write("index.html", "<!doctype html>");
		await initProject({ theme: "default", install: false, platform: "html" });
		const css = fs.readFileSync(path.join(tmpDir, "hex.css"), "utf8");
		expect(css).toContain('@import "tailwindcss"');
		expect(css).toContain("--primary");
		expect(css).toMatch(/\.dark \{\s*color-scheme: dark;/);
		expect(css).toContain("[data-shiki] span");
		expect(JSON.parse(fs.readFileSync(path.join(tmpDir, "hex.config.json"), "utf8"))).toMatchObject({
			framework: "html",
			platform: "html",
			aliases: { components: "components" },
		});
	});

	it("adds the Tailwind plugin to a Vite project with no config", async () => {
		write("index.html", "<!doctype html>");
		write("package.json", JSON.stringify({ devDependencies: { vite: "^8.0.0" } }));
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.readFileSync(path.join(tmpDir, "vite.config.js"), "utf8")).toBe(VITE_CONFIG);
		expect(stdout()).toContain('<link rel="stylesheet" href="/hex.css" />');
	});

	it("leaves an existing Vite config alone and prints the lines to add", async () => {
		write("package.json", JSON.stringify({ devDependencies: { vite: "^8.0.0" } }));
		write("vite.config.ts", "export default {};\n");
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.readFileSync(path.join(tmpDir, "vite.config.ts"), "utf8")).toBe("export default {};\n");
		expect(stdout()).toContain("plugins: [tailwindcss()]");
	});

	it.each(["vite.config.cjs", "vite.config.cts"])("does not shadow an existing %s", async (file) => {
		write("package.json", JSON.stringify({ devDependencies: { vite: "*" } }));
		write(file, "module.exports = {};\n");
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.existsSync(path.join(tmpDir, "vite.config.js"))).toBe(false);
		expect(stdout()).toContain(`Add the Tailwind plugin to ${file}`);
	});

	it("is not misled by a script named vite", async () => {
		write("package.json", JSON.stringify({ scripts: { vite: "echo" } }));
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.existsSync(path.join(tmpDir, "vite.config.js"))).toBe(false);
	});

	it("leaves a malformed package.json alone and still finishes", async () => {
		write("package.json", "{ nope");
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.readFileSync(path.join(tmpDir, "package.json"), "utf8")).toBe("{ nope");
		expect(stdout()).toContain("package.json is not valid JSON");
	});

	it("keeps the package.json indentation, and changes nothing on a second run", async () => {
		write("package.json", '{\n\t"name": "site"\n}\n');
		await initProject({ theme: "default", install: false, platform: "html" });
		const first = fs.readFileSync(path.join(tmpDir, "package.json"), "utf8");
		expect(first).toContain('\n\t"scripts"');
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.readFileSync(path.join(tmpDir, "package.json"), "utf8")).toBe(first);
	});

	it("moves the whole config to HTML, and keeps aliases the user changed", async () => {
		write("hex.config.json", JSON.stringify({ framework: "react", platform: "web", typescript: true, aliases: { components: "@/components", lib: "@/lib" } }));
		await initProject({ theme: "default", install: false, platform: "html" });
		const read = (): unknown => JSON.parse(fs.readFileSync(path.join(tmpDir, "hex.config.json"), "utf8"));
		expect(read()).toMatchObject({ framework: "html", platform: "html", typescript: false, aliases: { components: "components" } });
		write("hex.config.json", JSON.stringify({ platform: "web", aliases: { components: "src/ui" } }));
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(read()).toMatchObject({ aliases: { components: "src/ui" } });
	});

	it("adds a build:css script without Vite", async () => {
		write("package.json", JSON.stringify({ name: "site" }));
		await initProject({ theme: "default", install: false, platform: "html" });
		const pkg = JSON.parse(fs.readFileSync(path.join(tmpDir, "package.json"), "utf8"));
		expect(pkg.scripts["build:css"]).toBe(BUILD_CSS_SCRIPT);
		expect(stdout()).toContain('<link rel="stylesheet" href="/dist/hex.css" />');
	});

	it("keeps an existing hex.css unless asked to overwrite it", async () => {
		write("hex.css", "/* mine */");
		await initProject({ theme: "default", install: false, platform: "html" });
		expect(fs.readFileSync(path.join(tmpDir, "hex.css"), "utf8")).toBe("/* mine */");
		await initProject({ theme: "default", install: false, platform: "html", overwrite: new Set(["hex.css"]) });
		expect(fs.readFileSync(path.join(tmpDir, "hex.css"), "utf8")).toContain('@import "tailwindcss"');
	});
});
