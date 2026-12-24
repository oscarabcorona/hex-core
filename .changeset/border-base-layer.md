---
"@hex-core/tokens": patch
---

Tailwind v4: put the generated `body` and `*` rules in `@layer base`. They were outside every layer, so the default border color replaced utilities such as `border-destructive`. To fix an existing project, wrap those two rules in its `globals.css` with `@layer base { … }`.
