import type { UserConfig } from "tsdown";

/**
 * Shared tsdown (Rolldown + Oxc) settings for the workspace packages.
 *
 * Replaces tsup. Type declarations come from TypeScript 7 (Go), installed as
 * `@typescript/native` beside TypeScript 6 (see `scripts/tsgo.mjs` for why
 * both exist). Packages pass only what they genuinely differ on, the same
 * shape as `vitest.base.ts`.
 */

/**
 * Declaration emit through TypeScript 7's API. Maps stay off, as under tsup.
 * `typecheck` makes a type error fail the build, as tsup's declaration step
 * did: without it the generator emits with `noCheck` and exits 0.
 */
export const tsgoDts = {
	generator: "tsgo",
	tsgo: { moduleUrl: import.meta.resolve("@typescript/native") },
	sourcemap: false,
	typecheck: true,
} as const satisfies NonNullable<Exclude<UserConfig["dts"], boolean>>;

/**
 * Rolldown keeps JSDoc comments in its output; esbuild (under tsup) dropped
 * them and kept only legal and `@__PURE__`-style annotations. Matching that
 * keeps the published files the size they were.
 */
const comments = { legal: true, annotation: true, jsdoc: false } as const;

/**
 * Defaults every package build shares: ESM with `.js` files (tsdown would
 * pick `.mjs` on the node platform), ES2022 syntax (tsup read it from
 * tsconfig.base.json; tsdown only reads `engines`, which most packages lack),
 * source maps, esbuild's comment policy, and declarations unless a package
 * turns them off.
 * @param config - The package's own options; they override the defaults
 * @returns A tsdown config
 * @example
 * export default defineConfig(library({ entry: ["src/index.ts"] }));
 */
export function library(config: UserConfig): UserConfig {
	return {
		format: ["esm"],
		fixedExtension: false,
		target: "es2022",
		sourcemap: true,
		dts: tsgoDts,
		logLevel: "warn",
		...config,
		outputOptions: { comments, ...config.outputOptions },
	};
}

/**
 * One self-contained `dist/<name>.js` per entry, which is what tsup's
 * `splitting: false` gave.
 *
 * Rolldown always shares modules between entries through chunks and rejects
 * `codeSplitting: false` with more than one input, so each entry builds on
 * its own (milliseconds each). Declarations for every entry come from a
 * single types-only build, where shared chunks are harmless: types have no
 * runtime.
 * @param entry - Output name → source file
 * @param shared - Options common to every build (deps, platform, JSX)
 * @param overrides - Output name → options for that entry's JS build only
 * @returns The config array to pass to `defineConfig`
 */
export function selfContainedEntries(
	entry: Record<string, string>,
	shared: UserConfig,
	overrides: Record<string, UserConfig> = {},
): UserConfig[] {
	return [
		library({ ...shared, entry, dts: { ...tsgoDts, dtsOnly: true } }),
		...Object.entries(entry).map(([name, file]) =>
			library({
				...shared,
				...overrides[name],
				entry: { [name]: file },
				dts: false,
				outputOptions: { ...overrides[name]?.outputOptions, codeSplitting: false },
			}),
		),
	];
}
