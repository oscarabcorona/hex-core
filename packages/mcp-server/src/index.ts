import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { registerAllTools } from "./tools/index.js";

/** Read at run time: `package.json` is one level up from both `src/` and `dist/`. */
const { version } = z
	.object({ version: z.string() })
	.parse(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")));

/**
 * The `hex-core` MCP server.
 *
 * Tool implementations live one-per-file under `./tools/`; this entry
 * point only wires the manifest to a transport. It was a 1,312-line file
 * with all nineteen `registerTool` calls inline.
 */
const server = new McpServer({
	name: "hex-core",
	version,
});

registerAllTools(server);

/**
 * Connect the server to stdio and serve until the transport closes.
 */
async function main() {
	const transport = new StdioServerTransport();
	await server.connect(transport);
}

main().catch(console.error);
