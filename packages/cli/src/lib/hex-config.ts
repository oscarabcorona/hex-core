import * as fs from "node:fs";
import * as path from "node:path";
import { isErrnoException } from "./fs-errors.js";
import { type AliasConfig, DEFAULT_ALIASES } from "./rewrite-imports.js";

/** Name of the project config file. */
export const HEX_CONFIG = "hex.config.json";

/** What reading `hex.config.json` gave. */
export type HexConfigRead =
	| { status: "missing" }
	| { status: "invalid"; reason: string }
	| { status: "ok"; config: Record<string, unknown>; aliases: Partial<AliasConfig> };

/** Whether a value is a plain JSON object. */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Read `hex.config.json` and check the part every command relies on: valid
 * JSON, and aliases that are strings.
 * @param cwd - Project root
 * @returns The config, or why it can't be used
 */
export function readHexConfig(cwd: string): HexConfigRead {
	let config: unknown;
	try {
		config = JSON.parse(fs.readFileSync(path.join(cwd, HEX_CONFIG), "utf-8"));
	} catch (error) {
		if (isErrnoException(error) && error.code === "ENOENT") return { status: "missing" };
		return { status: "invalid", reason: error instanceof Error ? error.message : String(error) };
	}
	if (!isRecord(config)) return { status: "invalid", reason: "it must hold a JSON object" };

	const raw = config.aliases ?? {};
	if (!isRecord(raw)) return { status: "invalid", reason: '"aliases" must be an object' };
	const aliases: Partial<AliasConfig> = {};
	for (const key of ["components", "lib", "hooks"] as const) {
		const value = raw[key];
		if (value === undefined) continue;
		if (typeof value !== "string") return { status: "invalid", reason: `"aliases.${key}" must be a string` };
		aliases[key] = value;
	}
	return { status: "ok", config, aliases };
}

/**
 * The project's aliases, for a command about to write files. Exits when the
 * config is broken, because a guess would put files where nothing finds them.
 * @param cwd - Project root
 * @returns The configured aliases over the defaults, or null with no config
 */
export function requireAliases(cwd: string): AliasConfig | null {
	const read = readHexConfig(cwd);
	if (read.status === "invalid") {
		console.error(`Could not read ${HEX_CONFIG}: ${read.reason}.`);
		console.error("Fix the file and run the command again. Nothing was changed.");
		process.exit(1);
	}
	return read.status === "ok" ? { ...DEFAULT_ALIASES, ...read.aliases } : null;
}
