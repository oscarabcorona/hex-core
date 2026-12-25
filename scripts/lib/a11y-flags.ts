import { parseArgs } from "node:util";

/** Options of `pnpm run a11y-audit`. */
export interface CliFlags {
	dryRun: boolean;
	/** Also open every popup in the demos and scan it. */
	open: boolean;
	slugs: string[] | null;
	failOn: ("minor" | "moderate" | "serious" | "critical")[];
}

/**
 * Parse CLI flags from `process.argv.slice(2)`.
 * @param argv - Argument list excluding `node` and the script path.
 * @returns Parsed flags with defaults applied.
 * @throws {Error} On an unknown flag, a stray word or a flag without its value.
 */
export function parseFlags(argv: string[]): CliFlags {
	const { values } = parseArgs({
		// `pnpm run a11y-audit -- --open` hands the `--` over as well.
		args: argv.filter((arg) => arg !== "--"),
		options: {
			"dry-run": { type: "boolean", default: false },
			open: { type: "boolean", default: false },
			slug: { type: "string", multiple: true },
		},
	});
	return {
		dryRun: values["dry-run"],
		open: values.open,
		slugs: values.slug ?? null,
		failOn: ["critical", "serious"],
	};
}
