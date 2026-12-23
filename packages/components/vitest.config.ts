import { definePackageTests } from "../../vitest.base.js";

export default definePackageTests({
	environment: "happy-dom",
	tsx: true,
	setupFiles: ["./vitest.setup.ts"],
});
