import path from "node:path";
import { mergeConfig } from "vitest/config";
import { definePackageTests } from "../../vitest.base.js";

/** `pnpm test:proofs` runs the proofs. They take minutes, so `pnpm test` leaves them out. */
const PROOFS = process.env.PROOFS === "1";

const base = definePackageTests({
	environment: "happy-dom",
	tsx: true,
	setupFiles: ["./vitest.setup.ts"],
	...(PROOFS ? {} : { exclude: ["**/node_modules/**", "**/dist/**", "test/proofs/**"] }),
});

const at = (file: string) => path.resolve(import.meta.dirname, file);

/** Proofs run the source of every package, and may force options onto the demos. */
export default PROOFS
	? mergeConfig(base, {
			resolve: {
				alias: [
					{ find: /^react\/jsx-dev-runtime$/, replacement: at("test/proofs/catalog/jsx-dev-runtime.ts") },
					{ find: /^@hex-core\/components$/, replacement: at("src/index.ts") },
					{ find: /^@hex-core\/motion$/, replacement: at("../motion/src/index.ts") },
					{ find: /^@hex-core\/motion\/adapters\/motion$/, replacement: at("../motion/src/adapters/motion/index.ts") },
					{ find: /^@hex-core\/motion\/timeline$/, replacement: at("../motion/src/timeline/index.ts") },
				],
			},
			// A run for a few items leaves most files without a test.
			test: { passWithNoTests: true, globalSetup: ["./test/proofs/catalog/owners.ts"], setupFiles: ["./test/proofs/catalog/setup.ts"] },
		})
	: base;
