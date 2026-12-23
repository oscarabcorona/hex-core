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

Build with tsdown (Rolldown + Oxc) and emit type declarations with TypeScript 7 instead of tsup. Every entry point and export is unchanged, and so is every `"use client"` boundary except two hooks that now correctly carry one. The published JavaScript is 0.5–20% smaller because JSDoc comments are no longer copied into `dist`. Two fixes come with it: `DrawerPortal` from `@hex-core/components` is now typed as vaul's `Portal` rather than `any`, and the `use-ai-chat` and `use-streaming-message` entries now ship the `"use client"` directive their sources declare (before, a Server Component could import them without an error until a hook ran).
