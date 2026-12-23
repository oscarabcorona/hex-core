---
"@hex-core/cli": patch
"@hex-core/components": patch
"@hex-core/mcp": patch
"@hex-core/native": patch
"@hex-core/registry": patch
"@hex-core/tokens": patch
---

Point docs links at `docs.hex-core.dev`. The old `hex-core.dev` links to the shadcn registry (`/r/{name}.json`), the agent files (`/registry.json`, `/recipes.json`, `/graph.json`) and the React Native catalog returned 404. To install with the shadcn CLI, set `"@hex": "https://docs.hex-core.dev/r/{name}.json"` in `components.json`. `hex init` now prints a working link to the MCP setup guide.
