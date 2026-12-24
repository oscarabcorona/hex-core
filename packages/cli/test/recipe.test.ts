import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addComponents } from "../src/commands/add.js";
import { addRecipe } from "../src/commands/recipe.js";

vi.mock("../src/commands/add.js", () => ({ addComponents: vi.fn(async () => {}) }));

let tmpDir: string;
let originalCwd: string;
let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	originalCwd = process.cwd();
	tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hex-recipe-"));
	process.chdir(tmpDir);
	logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
	process.chdir(originalCwd);
	fs.rmSync(tmpDir, { recursive: true, force: true });
	logSpy.mockRestore();
});

it("prints a theme command that exists, with the project's stylesheet", async () => {
	fs.mkdirSync("src/app", { recursive: true });
	fs.writeFileSync("src/app/globals.css", "");
	await addRecipe("landing-page", { yes: true, overwrite: false });
	expect(logSpy.mock.calls.flat().join("\n")).toMatch(/hex theme apply [a-z-]+ --file src\/app\/globals\.css/);
	expect(addComponents).toHaveBeenCalledOnce();
});
