/**
 * Import and class rewriting for registry sources. The implementation lives
 * in `@hex-core/payload` so the CLI, the MCP tools and the POC builder all
 * rewrite identically; this module keeps the CLI's historical import path.
 */
export { type AliasConfig, DEFAULT_ALIASES, renderRegistrySource } from "@hex-core/payload";
