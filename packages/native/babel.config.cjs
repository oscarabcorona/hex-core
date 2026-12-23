/**
 * Used only by Jest. Published output is built by tsdown/Rolldown (see
 * tsdown.config.ts), and consumers' Metro builds bring their own Babel
 * config with `jsxImportSource: "nativewind"`.
 */
module.exports = {
	presets: ["module:@react-native/babel-preset"],
};
