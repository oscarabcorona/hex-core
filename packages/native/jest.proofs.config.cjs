// eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest loads this file as CommonJS.
const base = require("./jest.config.cjs");

/**
 * The proof run: every option combination and every reachable state of the
 * whole native catalog. Kept out of `jest` because it takes minutes.
 * @type {import("jest").Config}
 */
module.exports = {
	...base,
	testMatch: ["<rootDir>/test/proofs/**/*.test.tsx"],
	testTimeout: 600_000,
	moduleNameMapper: {
		...base.moduleNameMapper,
		// Lets a proof force options on to the elements a demo writes.
		"^react/jsx-runtime$": "<rootDir>/test/proofs/jsx-runtime.ts",
		"^real-jsx-runtime$": require.resolve("react/jsx-runtime"),
	},
};
