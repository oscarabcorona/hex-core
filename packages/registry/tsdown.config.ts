import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

export default defineConfig(
	library({ entry: ["src/index.ts", "src/schema.ts", "src/recipe-schema.ts"] }),
);
