import { defineConfig } from "tsdown";
import { library } from "../../tsdown.base.js";

/*
 * Three entries with split configs because only `index` needs the bin
 * shebang. `clients` ships TypeScript declarations so the docs app and any
 * other consumer can import the typed wiring data. `contract-test` is built
 * (rather than run via tsx) so CI doesn't need an extra runtime dependency.
 *
 * tsdown clears `dist/` once for the whole array before any config builds,
 * so every entry keeps the default `clean`.
 */
export default defineConfig([
	library({
		entry: { index: "src/index.ts" },
		platform: "node",
		dts: false,
		banner: { js: "#!/usr/bin/env node" },
	}),
	library({ entry: { clients: "src/clients.ts" }, platform: "node" }),
	library({ entry: { "contract-test": "src/contract.test.ts" }, platform: "node", dts: false }),
]);
