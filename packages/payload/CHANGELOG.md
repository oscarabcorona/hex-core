# @hex-core/payload

## 0.9.1

### Patch Changes

- f840e7e: Five components and two hooks for apps that people use every day.

  - `BottomNav`: the main sections of an app at the bottom of a phone screen, with badges and room for one main action. It hides from the width you choose.
  - `DateStrip`: a row of days to swipe or step through. A closed day can say why it is closed.
  - `SlotPicker`: free, nearly full and taken times for one day. If someone else takes the chosen time, it says so and keeps your value.
  - `NoticeBar`: a message across the page that stays until its cause is gone.
  - `SignaturePad`: draw a signature or type a name. Pass `signedFor`, and a signature stops counting when the text it was given for changes.
  - `usePersistentState`: state kept in the browser that says when it could not be kept.
  - `useUndo`: undo where each step takes back only its own change, and says why when it can't.

## 0.9.0

### Minor Changes

- ad548c3: - `hex theme apply` keeps your own variables and the dark theme. It could delete both.
  - `hex add` installs the type packages that chart items need, finds the package manager of a monorepo, works when tsconfig `extends` is a list, and exits after the prompt for large packages.
  - `hex add` and `hex migrate` write class names that Tailwind 3 knows in Tailwind 3 projects, so focus styles look right there.
  - Automatic installs work on Windows.
  - `hex init` writes a stylesheet that Vite projects load, and Tailwind v3 projects keep their existing config file. It finds `styles/globals.css` in Pages Router projects.
  - `hex add --overwrite` replaces only the components you name. It used to replace your edited `lib/utils.ts` and every dependency too. To refresh a dependency, name it. To refresh a file in `lib/`, delete it first.
  - `hex migrate` can be run in steps, and no longer deletes a file that is still in use. It keeps your edits in a `sonner.tsx` that is already converted.
  - `hex migrate` leaves a file as it is when its backup fails.
  - Commands exit with 1 when an install fails, when `hex.config.json` is broken, or when a path leaves the project.
  - The Claude Code setup now writes `.mcp.json`. The old file was not read for MCP servers.
  - `scaffold_project` returns code that compiles, and lists the names it does not know in `skipped`. Class names match the Tailwind 3 stylesheet it returns.
  - `hex add` warns when a project has a `react-resizable-panels` or `input-otp` that is too old.
  - `map_application` and `scaffold_poc` refuse a brief over 20,000 characters.
  - `buildPocFiles` throws when every item in the map is React Native, since it builds a Next.js app.
  - HTML items: Tabs follows right-to-left pages and leaves browser shortcuts such as Alt+Left alone. Dialog stays open when a drag that starts inside it ends on the backdrop. Popover and dropdown menus scroll when they are too tall, and form fields use 16px text on phones.
  - `hex poc` no longer has a role gate for settings frames, which never ran. Frames look the same for every role until they read `can`.

### Patch Changes

- 4be67b2: - `Menubar`: the left and right arrow keys move from one open menu to the next. The menu that was closing took the next one with it.
  - Text fields and select triggers (`Input`, `Textarea`, `Select`, `Combobox`, `DateField`, `TagsInput` and others) have one thin border and a lighter shadow. A ring inside the border made it look doubled.
  - `Autocomplete`: pressing the list's padding or scrollbar keeps the list open and the keyboard in the field.
  - `Drawer`: opening moves the keyboard into the panel. It used to stay on the button behind it. A field that you focus in `onOpenAutoFocus` keeps focus, also with `autoFocus`.
  - `RichText`: an invalid editor has the error border.
  - `Command` and `Combobox`: the empty message is now a disabled option in the list, because a listbox may hold only options. Tests that look for it by role need `option`. Put a button such as "Create" in a `CommandItem` with `forceMount`, or outside the list. A `className` on `CommandEmpty` adds to its own classes and no longer replaces them.
  - `MultiCombobox`: the list says that it takes several choices.
  - `Slider`: with several thumbs the root is a named group. With one, only the thumb carries the label.
  - `Meter`: has its name in server-rendered HTML.
  - `Kanban`: column titles are no longer page headers.
  - `Chord` and `Sankey`: the loading box has a role, so its label is read.
  - `Attachment`, `Reasoning`, `Task` and `Funnel`: labels just under a round number no longer read `1024.0 KB`, `10.0s` or `10.0%`.
  - `Tag` and `Attachment`: the AI hints say to move focus after a removal, and the demos do it.
  - Documented examples of `Input`, `Select`, `Checkbox`, `Progress` and `Stack` have labels.
- af6bf72: - Fields, checkboxes, radios and an unchecked `Switch` follow the darker `--input` color. Their border gets darker on hover and focus; it used to get lighter.
  - Outline `Button` and `Toggle`, `AlertDialogCancel`, `Stepper`, `Timeline`, `Plan`, `SkipNav`, `QRCode` and the empty `Chart` use `--border` in place of `--input`. They look the same unless your theme gives the two different values.
  - `Funnel`, `Pyramid`, `TreeMap` and `Sunburst`: labels have an outline in the page color, so they read on every shade and outside a narrow shape.
  - `Canvas`: nodes, zoom controls and the attribution follow the theme, dark mode included. A `style` on a node still wins, and a node with its own `background` keeps dark text unless you set `color`. **If you style nodes with a class,** write it as `.react-flow__node.my-node`: one class alone no longer wins.
  - `Message`: the user's bubble has a light tint and a thin edge in the primary color, and links in it have the color of the text. The bubble was almost the same as the page.
  - `Input` and `Textarea`: `aria-invalid` turns the border red, also on hover and focus. A `border-destructive` class is no longer needed.
  - The `html-*` items have the same changes.
- 6e2712a: Add 77 components: 71 core and 6 AI.

  - **Inputs:** number-field, field, fieldset, input-group, password-field, search-field, mask-input, phone-input, autocomplete, basic-select, editable, tags-input, mentions
  - **Choices:** segmented-control, rating, listbox, checkbox-group, checkbox-card, radio-card, cascader, tree-select, transfer-list, angle-slider, color-swatch
  - **Dates:** date-field, date-range-picker, date-time-picker, month-picker, schedule
  - **Display:** typography, kbd, item, data-list, stat, link, image, blockquote, highlight, inline-code, number-formatter, avatar-group, indicator, status, watermark, chart, carousel, lightbox, compare-slider, masonry, spoiler, qr-code, meter, progress-circle, overflow-list
  - **Overlays, navigation and helpers:** popconfirm, tour, floating-panel, loading-overlay, action-bar, floating-action-button, back-to-top, scroll-shadow, table-of-contents, skip-nav, button-group, copy-button, focus-trap, visually-hidden, portal, direction-provider
  - **Rich text and AI:** rich-text (needs the optional Tiptap packages), trace, context, message-diff, confirmation, questionnaire, marker

  Some of them use Base UI, where Radix has no equivalent. `@base-ui/react` is pinned to `~1.10.0` because its listbox is still a preview.

  The ones that need no JavaScript also ship as plain HTML: 22 new `html-*` items.

  Fixes to what already shipped:

  - `Toolbar`: a separator is now drawn as a line across the toolbar, not a short dash.
  - `Calendar`: days hidden by a limit no longer shift the first week under the wrong weekday, and a selected day keeps its color on hover.
  - `safeUrl`: `tel:` links and relative URLs with a colon keep their destination. It has its own file, `lib/safe-url`, and `lib/utils` still exports it.
  - `hex add` warns when the project has a package version the component does not support.
  - Components that build on an AI component now list it as a dependency in the graph and in MCP.
  - The guidance of 18 existing components points to the new ones.

  The main entry is about twice as large. Bundlers drop what you don't use, and deep imports such as `@hex-core/components/button` avoid the question.

- Updated dependencies [ad548c3]
- Updated dependencies [ad548c3]
- Updated dependencies [063bef1]
- Updated dependencies [af6bf72]
- Updated dependencies [6e2712a]
  - @hex-core/registry@0.12.0
  - @hex-core/tokens@1.7.0
  - @hex-core/themes@0.3.0

## 0.8.0

### Minor Changes

- f2a62eb: Add an HTML + Tailwind target: 53 `html-*` registry items for projects with no React.

  - **Registry:** `platform` gains `"html"` and `framework` gains `"html"`. 43 items are rendered from the examples of the server-safe React components, and 10 are hand-ported (button, checkbox, switch, select, accordion, popover, dialog, tabs, dropdown-menu, tooltip) on native HTML: `<dialog>`, `<details name>`, the `popover` attribute and native inputs. Dialog, tabs, dropdown-menu, tooltip and code-block ship a small dependency-free ES module for the behavior the browser lacks. New helpers: `deriveHtmlSchema`, `toHtmlSlug`, `isHtmlSlug`, `findReactIdioms`, `isComponentItem`, `toPlatformSlug`, `fromPlatformSlug` and `PLATFORM_SLUG_PREFIX`.
  - **CLI:** a root `index.html` with no UI framework (React, Vue, Svelte, Solid, Preact, Angular, Qwik, Astro) is detected as HTML; pass `--platform html` to use the markup in one of those. `hex init --platform html` writes `hex.css` (Tailwind v4 with the theme tokens) and sets up `@tailwindcss/vite` or a `build:css` script for the Tailwind CLI. `hex add button` installs `components/hex/button.html` (plus a `.js` where needed) unchanged and prints the script tag. React-only items are refused with a pointer to `hex list --platform html`.
  - **MCP:** HTML items are left out of every tool for now, by name as well as in search; they are installed with `hex add` only.
  - **Payload:** `loadRegistry()` and `loadRegistryItem()` now also return the 53 HTML items, with `platform: "html"`. Filter on `platform` if you only want React components (`isComponentItem` from `@hex-core/registry`), and upgrade `@hex-core/registry` with it if you parse the data with its schemas.

### Patch Changes

- e30c2f6: Build with tsdown (Rolldown + Oxc) and emit type declarations with TypeScript 7 instead of tsup. Every entry point and export is unchanged, and so is every `"use client"` boundary except two hooks that now correctly carry one. The published JavaScript is 0.5–20% smaller because JSDoc comments are no longer copied into `dist`. Two fixes come with it: `DrawerPortal` from `@hex-core/components` is now typed as vaul's `Portal` rather than `any`, and the `use-ai-chat` and `use-streaming-message` entries now ship the `"use client"` directive their sources declare (before, a Server Component could import them without an error until a hook ran).
- Updated dependencies [f2a62eb]
- Updated dependencies [e30c2f6]
- Updated dependencies [178d573]
  - @hex-core/registry@0.11.0
  - @hex-core/themes@0.2.8
  - @hex-core/tokens@1.6.0

## 0.7.1

### Patch Changes

- Support Mermaid 12 and wavesurfer.js 8, and refresh the toolchain.

  **`@hex-core/components`**: the optional `mermaid` peer widens to `^11.0.0 || ^12.0.0` and `wavesurfer.js` to `^7.8.0 || ^8.0.0`. Projects on the older majors keep working and need no change. `hex add diagram` and `hex add audio-player` now install the new majors.

  `Diagram` sets `layout: "dagre"` and `look: "classic"` itself. Mermaid 12 changed both defaults, which would have re-laid out and restyled existing diagrams on upgrade. Mermaid 12 needs Safari 17.4 or later; stay on `^11` if you support older browsers.

  **`@hex-core/payload`**: projects scaffolded by `hex poc` start from `react-hook-form` `^7.87.0`, `shiki` `^4.4.3` and `sonner` `^2.0.8`.

## 0.7.0

### Minor Changes

- c7d4ffb: React Native target (Theme K): a new `@hex-core/native` package, plus the substrate that lets one catalog serve two renderers.

  **`@hex-core/native`** — 26 components for Expo and React Native, built on NativeWind and `@rn-primitives`. Twelve primitives (Text, Button, Card, Badge, Avatar, Separator, Label, Input, Checkbox, Switch, Progress, Skeleton), eight overlays and form controls (Tabs, RadioGroup, Textarea, Dialog, AlertDialog, Popover, Tooltip, Select), a native-only BottomSheet, and five AI Kit components (Message, MessageList, Composer, ToolCall, Markdown). Every one carries the same machine-readable `ai` block as its web counterpart, so an agent gets the same guidance on either platform.

  The Markdown component is a real native renderer, not a wrapper: it shares the micromark parser the web component uses and replaces only the render step, walking an mdast tree into `Text` and `View`. Partial markup — an unterminated `**`, a half-typed fence, a dangling `[link](` — parses as literal text, so a streaming reply can be re-rendered on every token.

  **`@hex-core/registry`** — new `platform` field (`"web" | "native"`) on the component, item and index schemas, and `deriveNativeSchema()`, which builds a native schema from a web one plus an explicit diff. `accessibilityNotes`, `commonMistakes`, `examples` and `dependencies` are mandatory overrides rather than inherited, because that is where DOM assumptions hide. The field is optional on the authoring type and omitted from emitted JSON when it is `"web"`, so the existing catalog is byte-identical.

  **`@hex-core/tokens`** — `generateGlobalsCssNative()` and `themeToNativeTheme()`. Both resolve palette references to literal HSL triplets: React Native has no cascade for a `var()` chain to resolve through.

  **`@hex-core/cli`** — `hex init` and `hex add` learn `--platform`, and detect Expo, Expo Router and bare React Native projects on their own. On a native project `hex add button` installs `native-button`, and installing a component built for the other renderer is refused rather than silently copied. `hex init --platform native` writes the NativeWind config chain and the token stylesheet.

  **`@hex-core/mcp`** — `search_components` takes an optional `platform` filter and reports each item's platform. The enumeration ceiling rises from 200 to 500, because the catalog passed 200 items and a ceiling below the item count turns full enumeration into a silently partial one.

  **`@hex-core/payload`** — re-exports `resolveInternalDepForPlatform`, and `buildAppContext` now uses it. Internal dependencies name a source path (`primitives/text/text`) that is identical in a native item and a web one, so resolving it without the declaring item's platform sent a reader of a native Card to the React DOM `Text`. `AppContextInput` gains an optional `itemExists` predicate for the catalog to resolve against; it defaults to accepting every name, which leaves web payloads byte-identical. `KNOWN_NPM_VERSIONS` also gains pins for the native dependency set so `hex poc` stays off `latest` on that path too.

### Patch Changes

- b1720f9: DataTable migrates to `@tanstack/react-table` v9; `useAIChat` gains AI SDK v4 support.

  **`@hex-core/components`** — **Breaking for `DataTable` consumers.** TanStack Table v9 is a feature-opt-in rewrite, not a drop-in bump: `useReactTable` is gone from the root export (now `useTable`), and `getCoreRowModel()` survives only on the `./legacy` subpath where it is marked `@deprecated`. Because `data-table.tsx` ships verbatim to consumers through `hex add`, half-migrating onto the legacy shim would push deprecated code out to users — so this goes to the real v9 API.

  Two signature changes follow from v9's generics. `DataTableProps<TData>` now constrains `TData` to TanStack's `RowData` (an object or array shape), and `columns` takes v9's leading features generic:

  ```diff
  -const columns: ColumnDef<Payment>[] = [ … ]
  +import type { DataTableFeatures } from "@hex-core/components";
  +const columns: ColumnDef<DataTableFeatures, Payment>[] = [ … ]
  ```

  The new `dataTableFeatures` / `DataTableFeatures` exports name the registered feature set. Registration is load-bearing under v9: `rowSelectionFeature` backs `row.getIsSelected()` and `columnVisibilityFeature` backs `row.getVisibleCells()` — dropping either turns its call site into a compile error rather than a silent no-op. Sorting, filtering, and pagination remain opt-in; consumers compose their own feature set with `createSortedRowModel()` et al.

  `@tanstack/table-core` is now a direct (optional) peer, since the component imports the feature modules from it.

  `useAIChat` now accepts `@ai-sdk/react` v4 — the peer widens to `^3.0.0 || ^4.0.0`, so v3 consumers are unaffected. The v4 `useChat` contract was verified by mounting the real hook and asserting each field the adapter consumes (`status`, `messages`, `sendMessage`, `stop`, `regenerate`, `error`); the test suite mocks the SDK entirely and could not have caught a rename. Note v4 itself requires Node >= 22.

  **`@hex-core/payload`** — `KNOWN_NPM_VERSIONS` re-pinned for scaffolded POC projects: `@tanstack/react-table` moves to `^9.2.4`, `@tanstack/table-core` is added, and the radix ranges advance with the monorepo. These pins are what keep `hex poc` off `latest`, which is how a react-table major broke the data-table POC once before.

- Updated dependencies [c7d4ffb]
  - @hex-core/registry@0.10.0
  - @hex-core/tokens@1.5.0
  - @hex-core/themes@0.2.7

## 0.6.1

### Patch Changes

- Updated dependencies [993571d]
  - @hex-core/registry@0.9.0
  - @hex-core/themes@0.2.6
  - @hex-core/tokens@1.4.1

## 0.6.0

### Minor Changes

- c2ce968: Resolve example imports to the module that actually exports them. The catalog graph attributed every export of an item to its main module, so identifiers living in `components/_shared/*` — notably `mockAuthAdapter`, used by all six auth blocks — were imported from a path that doesn't export them. Graph nodes now carry an `exportPaths` map (identifier → module suffix) and codegen imports from it. `graphNodeSchema` gains the field, so this is additive public surface rather than a pure patch.

  Adds a POC regression guard over the composable surface: every block, plus every item whose example is import-led, is generated as a one-section route and checked for components or identifiers that are used but never imported or declared (TS2304). Items that genuinely need a client boundary are excluded explicitly, not silently — their examples require React state or pass functions, and generated pages are Server Components that also export `metadata`.

  Two known gaps this does **not** close: prop-shape drift (TS2322, e.g. the `Pagination` API above) needs a real typecheck over the generated tree; and 31 recipe-referenced items whose examples are bare JSX with no imports would still emit an unimported component if composed as a section.

- 0284051: Stop shipping whole graph nodes over the MCP wire.

  `query_graph explain button` cost 16,429 tokens — 8 % of a 200K context for
  one call — because each neighbour embedded the entire far-end graph node,
  `exports` and `exportPaths` included, plus an edge whose `source`/`target`
  merely restated the two slugs already present. Neighbours are now projected
  to the six fields a caller acts on: 3,181 tokens, and every hub drops 73–81 %.
  `neighbors` mode returns `{total, neighbors}` so a capped result says it was
  capped.

  `search_components` was unbounded. Called with no arguments — how an agent
  enumerates the catalog — it returned all 187 summaries at 24,018 tokens. It
  now pages at 20 and returns `{total, returned, results}`; pass `limit` (max 200) for more. Its matcher also treated the query as a substring, so `"and"`
  matched `command`; it now matches word prefixes, so `"butt"` still finds
  `button` and `"and"` does not.

  Both surfaces, plus `search_compositions`, `resolve_spec` and
  `map_application`, now have token ceilings in the contract test. None of them
  had one before, which is why neither cost was noticed.

  `resolveSpec` read the full item JSON for every candidate scoring above zero —
  133 of 187 items for a ten-token brief — before slicing to eight. The read
  moved past the slice; output is unchanged. `loadRecipes`, `listThemes` and the
  POC export index are memoised, and `hex add` no longer re-reads the same item
  from three call sites.

  `@hex-core/payload` gains a `wordSet` export (the matcher `search_components`
  now shares) and a named `ThemeSummary` type for `listThemes`.

- c2ce968: `hex poc` now scaffolds a demo, not just frames. A POC is the frames _demoed_ — without a way to reach the states that matter, a reviewer only ever sees one screenshot's worth of the product, and the states where a design actually fails stay invisible.

  Every generated app ships a floating demo panel (`components/demo-controls.tsx`) holding both controls in one surface:
  - **Viewing as** — re-renders every frame as `viewer`, `member` or `admin`. Frames gated on a capability say why they are unavailable instead of 404ing; `settings-page` recipes gate on `seeSettings`.
  - **Data** — flips every frame between its populated and empty state.

  Both live in cookies rather than query params, so a selection survives navigation instead of being a deep link. Generated pages became `async`, read `getDemoContext()`, and render the `empty` primitive when the panel asks for it. The vocabulary in `lib/demo.ts` is deliberately generic and meant to be extended — add roles, add capabilities, and scope real data through `can` rather than through the role name.

  `empty` and `select` join every install closure so the panel and the frames' empty states resolve even when the brief mapped neither. The scaffold also sets `devIndicators: false`, since Next's dev bubble sits on top of app chrome in exactly the screenshots a POC exists to produce.

- c2ce968: Ship every file a component actually imports.

  Thirty registry items were emitted with imports pointing at files that were
  never written beside them: `hex add auth-sign-in-split` produced a component
  importing six others that did not exist, and `markdown` was missing five.
  The file collector only followed same-directory siblings, `*-variants` and
  `_shared`, so a cross-directory import fell straight through.

  The collector now walks the import graph transitively — pulling in
  `button.tsx` also pulls in the `button-variants.tsx` it imports — and
  recognises two more shapes: cross-directory component imports
  (`../<name>/<name>`) and category-level shared modules (`../types`).
  `rewriteRegistryImports` gains the matching rule for the latter, so
  `../types.js` resolves to `@/components/ui/types` rather than pointing one
  directory above where the file lands.

  Across all 187 items, every relative import in an emitted file now resolves
  to a file that item ships. Thirty items gained 84 previously-missing files.

### Patch Changes

- Updated dependencies [c2ce968]
- Updated dependencies [c2ce968]
- Updated dependencies [c2ce968]
- Updated dependencies [c2ce968]
  - @hex-core/registry@0.8.0
  - @hex-core/themes@0.2.5
  - @hex-core/tokens@1.4.0

## 0.5.0

### Minor Changes

- 33440ea: Catalog graph engine + application map + POC builders. `parseGraph`/`loadGraph` load the new `registry/graph.json` (items + recipes + theme presets; `requires`/`composes`/`themes`/`related`/`instead-use` edges, curated communities, hub detection); pure query functions (`explainNode`, `neighbors`, `requiresClosure`, `affected`, `shortestPath`) back `hex graph` and MCP `query_graph`. `buildApplicationMap`/`mapFromRecipe` deterministically map a whole-application brief onto screens + a requires-closure install manifest (`hex.map.json`, zod `mapSchema`). `buildPocFiles`/`generatePageSource` emit the complete file tree of a standalone runnable Next.js demo app from a map, with known-good dependency pins and imports rewritten via the relocated `rewriteRegistryImports` (now exported here as the single shared implementation).

  `buildPocFiles` also repoints block-example image references at a bundled `public/placeholder.svg`, emits a `<main>` landmark on generated routes, pins first-party `@hex-core/*` dependencies (guarded by a new pin-coverage test), and writes a map whose install list matches the app it generated. `parseGraph` / `parseMap` check the format `version` before schema validation so a newer artifact produces an upgrade message rather than a bare literal error.

### Patch Changes

- Updated dependencies [0087190]
- Updated dependencies [2f7586f]
  - @hex-core/registry@0.7.0
  - @hex-core/themes@0.2.4
  - @hex-core/tokens@1.3.8

## 0.4.1

### Patch Changes

- Updated dependencies [e5d120e]
- Updated dependencies [e5d120e]
  - @hex-core/registry@0.6.0
  - @hex-core/themes@0.2.3
  - @hex-core/tokens@1.3.7

## 0.4.0

### Minor Changes

- 1264d32: Token-cost audit + calibration across every LLM-bound surface.

  **`@hex-core/payload`** — Bundled registry now resolves the page-recipe build path correctly: `scripts/build-registry.ts` branches on `recipe.kind` so the build no longer fails on `kind: "page"` recipes. The bundled `registry/items/` grew from 132 to 183 entries (51 blocks + AI elements + motion primitives that were previously stranded by the build).

  **`@hex-core/components` / `@hex-core/motion`** — Every component's `ai.tokenBudget` is now calibrated against the measured wire-shape (pretty-printed) `get_component_schema` token count — the shape MCP clients actually receive and rank by. Most primitives were under-declaring by 2–3× (`button` was 500 → 1,718; `cluster` was 250 → 938). Declared vs. measured is now within ±1 token across all 183 items. Wire output is unchanged; only the declared estimates were wrong.

  **`@hex-core/mcp`** — Added a contract-test regression gate: `get_component` ≤ 15K tokens, `get_component_schema` ≤ 2.5K, `emit_app_context` (N=20) ≤ 5K. Wire output remains pretty-printed (human-readable for debugging); ceilings reflect the actual response shape with ~20% headroom over current max.

  New maintenance script at `scripts/audit-tokens.ts` (`pnpm audit:tokens`) measures every LLM-bound surface — MCP tool responses, recipes, skills, the bundled registry — and writes `packages/mcp-server/TOKEN_AUDIT.md`. Pass `--update-budgets` to push measured numbers back into each schema's `ai.tokenBudget` literal. The audit asserts the bundled `@hex-core/payload` registry stays in sync with the repo-root `registry/` and bails loud if they drift.

  Realistic compound load (4 SKILL.md packs + `emit_app_context` at N=20 + 1 page-recipe) is ~10K tokens — 5% of Claude's 200K window. There is no context-window pressure; this PR ships measurement, calibration, and a regression gate so future surface additions don't silently bloat MCP responses.

### Patch Changes

- Updated dependencies [ee2b71d]
  - @hex-core/registry@0.5.2

## 0.3.0

### Minor Changes

- b28f8ee: feat(recipes): page-recipe system foundation

  Recipes can now describe whole pages, not just component bundles. A recipe
  gains an optional `kind` (`component` — the default and every existing recipe,
  or `page`), plus page-only fields: `pageType` (`landing` | `app` | `ecommerce`),
  a recommended `theme` (token preset + whole-page token budget), an ordered
  `sections` list (each a section block with an `intent`), and a `layout` brief.
  - `build-registry` validates section blocks against the catalog and derives
    checklist items from their `ai` metadata, same as component steps.
  - MCP `get_recipe` returns the full page spec in one call; `list_recipes`
    surfaces `kind`/`pageType` so an LLM can find the page recipe for a request.
  - CLI `hex recipe add <page>` installs the section blocks in order and surfaces
    the recommended theme + layout. `hex recipe list` tags page recipes.

  Fully backward-compatible — every existing recipe still validates and installs
  unchanged.

### Patch Changes

- Updated dependencies [b28f8ee]
- Updated dependencies [b28f8ee]
- Updated dependencies [b28f8ee]
- Updated dependencies [b28f8ee]
  - @hex-core/registry@0.5.0
  - @hex-core/themes@0.2.2
  - @hex-core/tokens@1.3.6

## 0.2.4

### Patch Changes

- Updated dependencies [398bc7d]
  - @hex-core/registry@0.4.0
  - @hex-core/themes@0.2.1
  - @hex-core/tokens@1.3.4

## 0.2.3

### Patch Changes

- 870fbcc: chore: rebrand "Hex UI" → "Hex Core" across the published surface

  Project name aligns with the `@hex-core/*` npm scope, the `hex-core` GitHub repo, and `hex-core.dev` domain. User-facing strings, package descriptions, READMEs, MCP server name + bin, skill directory naming, payload output headers, and the registry top-level name all switch from `Hex UI` / `hex-ui` → `Hex Core` / `hex-core`.

  **Migration for existing consumers:**
  - `hex-ui-mcp` binary renamed to `hex-core-mcp`. If you have a shell alias or script that calls `hex-ui-mcp` directly, update it. The canonical `npx -y @hex-core/mcp` invocation is unchanged.
  - Bundled skill directories renamed `skills/hex-ui-*` → `skills/hex-core-*`. Re-run `npx @hex-core/cli skills install --overwrite` to migrate `.claude/skills/hex-ui-*` to the new names. The CLI's skill detector now looks for the `hex-core-` prefix only.
  - Docs site `localStorage` theme key renamed from `hex-ui-theme` to `hex-core-theme`; users will see the system-default theme on first reload after upgrade.
  - MCP server's handshake `name` is now `hex-core` (was `hex-ui`). Clients connect by stdio command, not by name lookup, so this is informational only.
  - Recommended MCP config key in docs is now `"hex-core"`. Existing configs keyed `"hex-ui"` keep working — the key is a user-chosen label.

  Output formats: `emit_app_context` headers are now `# App context — Hex Core`, `emit_figma_tokens` collection naming is `Hex Core — <theme>`. Anything snapshotting these strings should refresh.

  No public TypeScript API surface changed.

- Updated dependencies [870fbcc]
  - @hex-core/registry@0.3.5

## 0.2.2

### Patch Changes

- 8f53d79: feat(themes): 71 brand-derived theme presets (Tesla, Stripe, Linear, …)

  Imports the full
  [voltagent/awesome-design-md](https://github.com/voltagent/awesome-design-md)
  catalog (MIT-licensed, distributed via `getdesign`) as ready-to-use
  theme presets. Studio's preset switcher now has 74 themes available
  out of the box (3 first-party + 71 brand-derived).

  **`@hex-core/themes`** (minor):
  - 71 new presets at `packages/themes/src/presets/<slug>.ts`, one per
    brand. Spans 9 categories: AI/LLM, dev-tools, backend, productivity,
    design, fintech, e-commerce, media, automotive.
  - Each preset carries a full WCAG-AA-validated light + dark token set,
    plus brand metadata (`brand`, `category`, `tags`, `attribution`) and
    the verbatim source markdown brief as `designBrief` — so LLM agents
    reading the `Copy for LLM` payload get typography + motion +
    composition guidance alongside the tokens.
  - `searchThemes({ category, tags, query })` filters the catalog by any
    combination of those axes.
  - `extendTheme(base, overrides)` composes a new theme from a preset
    with user-provided token overrides (deep-merged + re-validated via
    `strictThemeSchema`).
  - `presetsByCategory` and `presetSlugs` indexes for category-aware UIs.
  - Per-preset deep imports: `@hex-core/themes/presets/tesla` resolves
    to a 28KB chunk; the full barrel is 1.6MB. Tree-shake at will.

  **`@hex-core/registry`** (patch):
  - `themeSchema` gains optional `brand` / `category` / `tags` /
    `designBrief` / `attribution` fields. All-optional so existing
    themes (`default`, `midnight`, `ember`) pass unchanged.
  - New `themeCategorySchema` enum (9 categories) and
    `themeAttributionSchema` for provenance metadata.

  **`@hex-core/tokens`** (patch):
  - New `buildTokenSet(seeds, mode)` helper extracted from the CLI's
    interactive flow. Both the CLI and the new `import-voltagent`
    script share a single source of truth for "build a complete
    TokenSet from 5 seed values."

  **`@hex-core/payload`** (patch):
  - `listThemes()` / `getTheme()` / `themes` now return the merged
    catalog (OSS + voltagent presets), so Studio's `/studio/copy` LLM
    payload sees every preset.
  - `AppContextTheme` carries the new metadata; `buildAppContext`
    emits a `## Design brief` block when present, plus a `brand /
category / tags` line and an attribution footer.

  **`@hex-core/mcp`** (patch):
  - New `search_themes` tool — filter the catalog by `category`,
    `tags`, and/or free-text `query`. Returns the same shape as
    `list_themes`, filtered.
  - `list_themes` description updated to mention the 71 brand presets.

  **`@hex-core/cli`** (patch):
  - `hex theme list` lists every preset grouped by category, with
    `--category` / `--tag` / `--json` filters.
  - `hex theme init --preset <slug>` — alias for `--name` that
    reads more naturally; works against any of the 74 presets.
  - `hex theme apply <slug>` likewise accepts any preset.

  **Reproducibility** — `pnpm import:themes:fetch` vendors the briefs from
  `getdesign@latest` (or a pinned version) into `.cache/getdesign-templates/`
  via `npm pack`. `pnpm import:themes` then deterministically regenerates
  every preset (no API calls). Per-preset extraction outcomes — including
  low-confidence picks that warrant manual review — are logged to
  `.context/voltagent-import.md`.

  **Visual baselines** — refreshes 6 dark-mode snapshots (`button`,
  `data-table`, `form`, `progress`, `slider`, `tabs`). These catch up with
  the destructive-foreground darkening landed in the prior a11y PR — they
  weren't pixel-refreshed at the time. No new visual diffs introduced by
  this PR's code paths.

  **Attribution** — each generated preset file carries a header
  linking to the upstream MIT-licensed source; the full LICENSE text
  is preserved at `LICENSES/voltagent-MIT.md`. Brand presets are
  _style references inspired by publicly visible design systems_,
  not endorsements.

- Updated dependencies [8f53d79]
  - @hex-core/themes@0.2.0
  - @hex-core/registry@0.3.2
  - @hex-core/tokens@1.3.2

## 0.2.1

### Patch Changes

- Updated dependencies [b9a072d]
  - @hex-core/registry@0.3.0
  - @hex-core/tokens@1.2.1

## 0.2.0

### Minor Changes

- 3524173: feat: extract @hex-core/payload — pure-function builders for paste-into-LLM payloads

  Closes findings #18 (stale-tokens drift) and #19 (no programmatic builder export)
  together. The MCP server's pure-function builders (`buildAppContext`,
  `buildFigmaTokens`, `resolveSpec`) plus the registry / recipe / theme loaders
  move to a new `@hex-core/payload` workspace package, importable directly by
  Next.js apps, generator scripts, and CI fixtures — no MCP subprocess needed.

  **New `@hex-core/payload@0.1.0`:**
  - `buildAppContext`, `buildFigmaTokens`, `buildFigmaPayload`, `resolveSpec` — pure functions
  - `getTheme`, `listThemes`, `themes` + the four transformers (`themeToCss`, `themeToFlatJson`, `themeToTailwindConfig`, `generateGlobalsCss`)
  - `loadRegistry`, `loadRegistryItem`, `loadRecipes`, `loadRecipe`, `internalDepToSlug`, `SLUG_REGEX`, `getRegistryDir`
  - All public types (`AppContextInput`, `FigmaVariablesPayload`, `RegistryIndex`, `Recipe`, etc.)
  - Bundles the registry data into the published tarball (`prebuild` cp + `files: ["dist", "registry", ...]`).
  - Depends on `@hex-core/tokens@^1.2.0` for theme data — **no inlining**.

  **Closes finding #18:** the previous `mcp-server/src/tools/theme-loader.ts` inlined
  theme data per its own comment ("to avoid runtime dependency on `@hex-core/tokens`").
  That inlining had drifted: `mcp@0.3.0` shipped pre-v1.1.1 destructive (`0 84.2%
60.2%`) and muted-foreground (`240 3.8% 46.1%`) values while consumers' installed
  `@hex-core/tokens@^1.2.0` already had the corrected values (`0 72% 45%`,
  `240 4% 38%`). After this change, payload pulls themes from `@hex-core/tokens`
  directly — single source of truth, no drift. Locked at the protocol level by a
  new contract-test assertion (`emit_app_context` output now asserted to contain
  `--destructive: 0 72% 45%` and to NOT contain the stale `0 84.2% 60.2%`).

  **Closes finding #19:** the studio (and any future generator script or CI
  fixture) can now `import { buildAppContext } from "@hex-core/payload"` rather
  than spawning an MCP subprocess + speaking JSON-RPC over stdio. The MCP server's
  binary still wraps these functions for stdio-transport consumers — both surfaces
  share one implementation.

  **Public-API change to the LLM payload format:** the emitted `## globals.css`
  block now reflects `@hex-core/tokens@^1.2.0` token values, not the frozen
  mcp@0.3.0 snapshot. Notable but non-breaking — markdown structure / section
  order / interface unchanged; only token VALUES shift to the canonical current.

  **`@hex-core/mcp@0.4.0` refactor (the bump in this changeset):**
  - All `src/tools/*.ts` source files removed (moved to payload). `tools/` directory deleted.
  - `index.ts` imports from `@hex-core/payload` — tool handlers unchanged.
  - Drops `prebuild` registry-copy script (payload owns the registry bundle now).
  - Drops `registry/` from `files` (mcp tarball ~1MB lighter; consumers pick up registry from payload's installed location via node resolution).
  - `test` script reduces to `test:contract` (other test files moved to payload).
  - New 9th contract-test assertion locks the #18 fix (proves emitted globals.css contains current tokens).
