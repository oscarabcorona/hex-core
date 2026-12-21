---
"@hex-core/components": minor
"@hex-core/payload": minor
"@hex-core/themes": minor
"@hex-core/mcp": minor
"@hex-core/cli": minor
---

Sections for local businesses, components for approving agent work, and briefs that are understood in everyday words.

**New blocks and components:** `marketing-gallery`, `marketing-price-list`, `marketing-location`, `app-notification-menu`, `approval-card`, `image-compare`, `preview-card` and `usage-meter`.

**Extended:** `marketing-hero` gains `layout="photo"`; `stepper` gains `orientation="responsive"`, the `attention` status and `statusLabels`; `app-shell` gains `collapsible` (icon rail) and `labels`; `app-sidebar-nav` gains submenus through `items`.

**New page recipe:** `local-business-page` — photo hero, gallery, price list, reviews, location with opening hours, and a contact form.

**`resolve_spec` and `hex map`:** filler words no longer score, singular and plural match, accents are ignored, and a local table maps business and feature words in English and Spanish to blocks and recipes. "Website for a bakery with photos, prices and opening hours" now returns `local-business-page` with the gallery, price list and location blocks, instead of `badge` and `cluster`. "Web app for invoices" maps to `app-page`. A brief that names one piece of interface, such as "hotel booking calendar", still gets that piece. Scores and reasons change for existing briefs.

**Themes:** list and search results now carry `brand` and a `usageNote` on the 71 brand-named presets, saying they are style references and not a customer's own brand. `hex map` never picks one by itself. `get_theme` returns the `usageNote` as a second text block for those presets, so read the first block when you need only the CSS or JSON.

**Dependencies:** registry items now list every npm package their files import and every component their main file uses. The build reads both from the code, so a schema that leaves them out can no longer ship an item that does not compile.

`hex init` now links to `https://hex-core.dev/docs/mcp`; the old link was a 404.
