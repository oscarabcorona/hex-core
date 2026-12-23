---
"@hex-core/registry": minor
"@hex-core/cli": minor
"@hex-core/mcp": patch
"@hex-core/payload": minor
---

Add an HTML + Tailwind target: 53 `html-*` registry items for projects with no React.

- **Registry:** `platform` gains `"html"` and `framework` gains `"html"`. 43 items are rendered from the examples of the server-safe React components, and 10 are hand-ported (button, checkbox, switch, select, accordion, popover, dialog, tabs, dropdown-menu, tooltip) on native HTML: `<dialog>`, `<details name>`, the `popover` attribute and native inputs. Dialog, tabs, dropdown-menu, tooltip and code-block ship a small dependency-free ES module for the behavior the browser lacks. New helpers: `deriveHtmlSchema`, `toHtmlSlug`, `isHtmlSlug`, `findReactIdioms`, `isComponentItem`, `toPlatformSlug`, `fromPlatformSlug` and `PLATFORM_SLUG_PREFIX`.
- **CLI:** a root `index.html` with no UI framework (React, Vue, Svelte, Solid, Preact, Angular, Qwik, Astro) is detected as HTML; pass `--platform html` to use the markup in one of those. `hex init --platform html` writes `hex.css` (Tailwind v4 with the theme tokens) and sets up `@tailwindcss/vite` or a `build:css` script for the Tailwind CLI. `hex add button` installs `components/hex/button.html` (plus a `.js` where needed) unchanged and prints the script tag. React-only items are refused with a pointer to `hex list --platform html`.
- **MCP:** HTML items are left out of every tool for now, by name as well as in search; they are installed with `hex add` only.
- **Payload:** `loadRegistry()` and `loadRegistryItem()` now also return the 53 HTML items, with `platform: "html"`. Filter on `platform` if you only want React components (`isComponentItem` from `@hex-core/registry`), and upgrade `@hex-core/registry` with it if you parse the data with its schemas.
