import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

export default defineConfig(
	library({
		entry: ["src/index.ts"],
		platform: "node",
		dts: false,
		banner: { js: "#!/usr/bin/env node" },
	}),
);
