import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

export default defineConfig(
	library({
		entry: {
			index: "src/index.ts",
			"timeline/index": "src/timeline/index.ts",
			"adapters/motion/index": "src/adapters/motion/index.ts",
		},
		platform: "neutral",
		// Every entry uses React hooks / context, so the whole package is
		// client-only. Bundling drops per-file "use client" directives; the
		// banner re-applies it on each output file so consumers can import the
		// wrappers directly into a Server Component (RSC) page without an RSC
		// boundary error.
		banner: { js: '"use client";' },
		checks: { moduleLevelDirective: false },
		deps: { neverBundle: ["react", "react-dom", "motion", "motion/react", "@hex-core/registry"] },
	}),
);
