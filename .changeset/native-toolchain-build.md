---
"@hex-core/cli": patch
"@hex-core/components": patch
"@hex-core/mcp": patch
"@hex-core/motion": patch
"@hex-core/native": patch
"@hex-core/payload": patch
"@hex-core/registry": patch
"@hex-core/themes": patch
"@hex-core/tokens": patch
---

Build with tsdown (Rolldown + Oxc) and emit type declarations with TypeScript 7 instead of tsup. Every entry point, export and `"use client"` boundary is unchanged, and the published JavaScript is 0.5–20% smaller because JSDoc comments are no longer copied into `dist`. Two type-level fixes come with it: `DrawerPortal` from `@hex-core/components` is now typed as vaul's `Portal` rather than `any`, and the `use-ai-chat` and `use-streaming-message` entries keep the `"use client"` directive their sources declare.
