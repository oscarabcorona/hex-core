---
"@hex-core/components": minor
"@hex-core/registry": minor
"@hex-core/payload": minor
"@hex-core/themes": minor
"@hex-core/mcp": minor
"@hex-core/cli": minor
---

Sections for local businesses, components for approving agent work, and briefs that are understood in everyday words.

**New blocks and components:** `marketing-gallery`, `marketing-price-list`, `marketing-location`, `app-notification-menu`, `approval-card`, `image-compare`, `preview-card` and `usage-meter`.

**Extended:** `marketing-hero` gains `layout="photo"`; `stepper` gains `orientation="responsive"` and the `attention` status; `app-shell` gains `collapsible` (icon rail); `app-sidebar-nav` gains submenus through `items`.

**`resolve_spec` and `hex map`:** filler words no longer score, singular and plural match, accents are ignored, and a local table maps business and feature words in English and Spanish to blocks and recipes. "Website for a bakery with photos, prices and opening hours" now returns the gallery, price list and location blocks with `landing-page`, instead of `badge` and `cluster`. Scores and reasons change for existing briefs.

**Themes:** list and search results now carry `brand` and a `usageNote` on the 71 brand-named presets, saying they are style references and not a customer's own brand. `hex map` never picks one by itself.

`hex init` now links to `https://hex-core.dev/docs/mcp`; the old link was a 404.
