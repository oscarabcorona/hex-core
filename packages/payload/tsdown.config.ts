import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

export default defineConfig(
	library({
		entry: ["src/index.ts"],
		platform: "node",
		deps: { neverBundle: ["@hex-core/registry", "@hex-core/tokens"] },
	}),
);
