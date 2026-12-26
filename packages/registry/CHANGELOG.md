# @hex-core/registry

## 0.12.0

### Minor Changes

- ad548c3: Fixes from a full audit in Chromium, Firefox, WebKit and iOS Safari, on React 18 and 19.

  **Loading the package**

  - The main entry works on React 18 again. It crashed on import because one component used a React 19 function.
  - The main entry now re-exports one file per component, so bundlers drop what you don't use. One `Button` used to bring the whole library with it.
  - Mixing `@hex-core/components` and `@hex-core/components/<name>` imports is safe: both share the same context.
  - `react-resizable-panels` must be 4 or later and `input-otp` 1.3 or later. `Resizable` never worked with older panels versions. `ai` is a new optional peer of `useAIChat`.

  **Fixes you may notice**

  - Dialog, AlertDialog, Sheet, Drawer and long menus scroll when they are taller than the window.
  - `Drawer` stops 6rem below the edge of the window, also with `h-full`. Pass `max-h-none` to fill it. Side drawers and snap points still use the full height.
  - `TabsList` scrolls sideways when its tabs don't fit. For taller tabs, give it `h-auto`.
  - Schedule rendered on a server in another time zone shows the browser's times after it loads.
  - Popovers of DateRangePicker, DateTimePicker, Tour, FloatingActionMenu and RichText open in the right place on React 18.
  - Text fields use 16px text on phones, so iOS no longer zooms in when one gets focus.
  - Selected, checked and focused states show in Windows high contrast mode.
  - Tree, Kanban, sortable lists and five charts work with the keyboard. Drag and drop works by touch after a short press.
  - Toasts follow the page's theme and can be clicked over an open Dialog.
  - `useAIChat` uses `api`, `headers` and `body`, and shows restored conversations.
  - Auth blocks let a Next.js `redirect()` from your adapter through.
  - With "reduce motion" on, popups, drawers, accordions, chevrons and switches change without sliding, zooming or turning.
  - Cancelling a form reset no longer changes any field.
  - Sankey, Chord and LineChart no longer crash on cyclic, empty or extreme data.

  On React 18, `ref` stays empty on the newer components that take it as a plain prop. Their `ref` is now marked "Needs React 19".

  **Check these if you test against the markup**

  - `Message` stacks its content. For an avatar beside the text, pass `className="flex gap-3 space-y-0"`.
  - The button role in `Flashcard` is on an inner button, not the root.
  - `Branch` and `Deck` use `aria-disabled` at the ends, so keyboard focus is kept.
  - `DatePicker`'s button includes the chosen date in its accessible name.
  - Auth and marketing blocks no longer use fixed ids. `AuthVerifyOtp` accepts digits only.
  - `AuthSignInSplit` no longer renders a `<main>`. Put it inside your page's own.
  - `DatePicker` keeps the date when its day is picked again. A Clear button empties it; pass `required` to hide the button.
  - `useSortableItem` returns `onMouseDown` and `onTouchStart` listeners instead of `onPointerDown`.
  - Some state classes are spelled so that Tailwind 3 knows them too. To override one, use the same spelling: `aria-[invalid=true]:` instead of `aria-invalid:`, `data-[disabled]:` instead of `data-disabled:`, and `[&>*:not(:first-child)]:` for the overlap of `AvatarGroup`.

  New: `titleAs` on `Empty` (now with `h1`), `CommerceProductDetail`, `CommerceCheckout` and `AuthSignInSplit`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`, `DndProvider touchActivation`, `inputGroupInputClasses`, and `as` on `AlertTitle` for its heading level.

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

## 0.11.0

### Minor Changes

- f2a62eb: Add an HTML + Tailwind target: 53 `html-*` registry items for projects with no React.

  - **Registry:** `platform` gains `"html"` and `framework` gains `"html"`. 43 items are rendered from the examples of the server-safe React components, and 10 are hand-ported (button, checkbox, switch, select, accordion, popover, dialog, tabs, dropdown-menu, tooltip) on native HTML: `<dialog>`, `<details name>`, the `popover` attribute and native inputs. Dialog, tabs, dropdown-menu, tooltip and code-block ship a small dependency-free ES module for the behavior the browser lacks. New helpers: `deriveHtmlSchema`, `toHtmlSlug`, `isHtmlSlug`, `findReactIdioms`, `isComponentItem`, `toPlatformSlug`, `fromPlatformSlug` and `PLATFORM_SLUG_PREFIX`.
  - **CLI:** a root `index.html` with no UI framework (React, Vue, Svelte, Solid, Preact, Angular, Qwik, Astro) is detected as HTML; pass `--platform html` to use the markup in one of those. `hex init --platform html` writes `hex.css` (Tailwind v4 with the theme tokens) and sets up `@tailwindcss/vite` or a `build:css` script for the Tailwind CLI. `hex add button` installs `components/hex/button.html` (plus a `.js` where needed) unchanged and prints the script tag. React-only items are refused with a pointer to `hex list --platform html`.
  - **MCP:** HTML items are left out of every tool for now, by name as well as in search; they are installed with `hex add` only.
  - **Payload:** `loadRegistry()` and `loadRegistryItem()` now also return the 53 HTML items, with `platform: "html"`. Filter on `platform` if you only want React components (`isComponentItem` from `@hex-core/registry`), and upgrade `@hex-core/registry` with it if you parse the data with its schemas.

### Patch Changes

- e30c2f6: Build with tsdown (Rolldown + Oxc) and emit type declarations with TypeScript 7 instead of tsup. Every entry point and export is unchanged, and so is every `"use client"` boundary except two hooks that now correctly carry one. The published JavaScript is 0.5–20% smaller because JSDoc comments are no longer copied into `dist`. Two fixes come with it: `DrawerPortal` from `@hex-core/components` is now typed as vaul's `Portal` rather than `any`, and the `use-ai-chat` and `use-streaming-message` entries now ship the `"use client"` directive their sources declare (before, a Server Component could import them without an error until a hook ran).

## 0.10.0

### Minor Changes

- c7d4ffb: React Native target (Theme K): a new `@hex-core/native` package, plus the substrate that lets one catalog serve two renderers.

  **`@hex-core/native`** — 26 components for Expo and React Native, built on NativeWind and `@rn-primitives`. Twelve primitives (Text, Button, Card, Badge, Avatar, Separator, Label, Input, Checkbox, Switch, Progress, Skeleton), eight overlays and form controls (Tabs, RadioGroup, Textarea, Dialog, AlertDialog, Popover, Tooltip, Select), a native-only BottomSheet, and five AI Kit components (Message, MessageList, Composer, ToolCall, Markdown). Every one carries the same machine-readable `ai` block as its web counterpart, so an agent gets the same guidance on either platform.

  The Markdown component is a real native renderer, not a wrapper: it shares the micromark parser the web component uses and replaces only the render step, walking an mdast tree into `Text` and `View`. Partial markup — an unterminated `**`, a half-typed fence, a dangling `[link](` — parses as literal text, so a streaming reply can be re-rendered on every token.

  **`@hex-core/registry`** — new `platform` field (`"web" | "native"`) on the component, item and index schemas, and `deriveNativeSchema()`, which builds a native schema from a web one plus an explicit diff. `accessibilityNotes`, `commonMistakes`, `examples` and `dependencies` are mandatory overrides rather than inherited, because that is where DOM assumptions hide. The field is optional on the authoring type and omitted from emitted JSON when it is `"web"`, so the existing catalog is byte-identical.

  **`@hex-core/tokens`** — `generateGlobalsCssNative()` and `themeToNativeTheme()`. Both resolve palette references to literal HSL triplets: React Native has no cascade for a `var()` chain to resolve through.

  **`@hex-core/cli`** — `hex init` and `hex add` learn `--platform`, and detect Expo, Expo Router and bare React Native projects on their own. On a native project `hex add button` installs `native-button`, and installing a component built for the other renderer is refused rather than silently copied. `hex init --platform native` writes the NativeWind config chain and the token stylesheet.

  **`@hex-core/mcp`** — `search_components` takes an optional `platform` filter and reports each item's platform. The enumeration ceiling rises from 200 to 500, because the catalog passed 200 items and a ceiling below the item count turns full enumeration into a silently partial one.

  **`@hex-core/payload`** — re-exports `resolveInternalDepForPlatform`, and `buildAppContext` now uses it. Internal dependencies name a source path (`primitives/text/text`) that is identical in a native item and a web one, so resolving it without the declaring item's platform sent a reader of a native Card to the React DOM `Text`. `AppContextInput` gains an optional `itemExists` predicate for the catalog to resolve against; it defaults to accepting every name, which leaves web payloads byte-identical. `KNOWN_NPM_VERSIONS` also gains pins for the native dependency set so `hex poc` stays off `latest` on that path too.

## 0.9.0

### Minor Changes

- 993571d: Add `toShadcnRegistryItem` + `shadcnRegistryItemSchema`: project any Hex registry item into shadcn registry-item wire format (category→type mapping, heavyPeer folded into dependencies, cssVariables pivoted to cssVars, `ai` block riding along verbatim). Powers the docs site's `/r/{name}.json` route so `npx shadcn@latest add @hex/<slug>` works against the `@hex` namespace.

## 0.8.0

### Minor Changes

- c2ce968: Make derivable schema fields optional, and add a palette tier to themes.

  `componentSchemaDefinition` now defaults `props`, `variants`, `slots`,
  `tokensUsed`, `examples`, `tags` and `dependencies`, so a new component's
  `.schema.ts` declares only what a human actually knows — roughly fifteen
  lines instead of ninety. The new `ComponentSchemaInput` type is what authors
  annotate with; `ComponentSchemaDefinition` stays the post-defaults shape that
  tooling consumes, so existing consumers are unaffected.

  Themes gain an optional `palette` — the raw colour ramp — and `tokenValue`
  gains an optional `ref` recording which ramp entry a token was drawn from.
  `value` still carries the resolved literal, so contrast math and dark-mode
  derivation are unchanged.

## 0.7.0

### Minor Changes

- 0087190: feat(recipes): chatbot recipe — wires Phase 3 hooks end-to-end

  New `component`-kind recipe (`chatbot`) that composes the AI Kit Phase 3 hooks
  with the chat primitives into a working streaming chatbot — the end-to-end proof
  that `useAIChat` + `useStreamingMessage` drop into a real UI.

  Steps: `use-ai-chat` (model wiring + composer slice) → `message-list` / `message`
  → `markdown` (streaming-safe assistant rendering) → `composer`, with
  `use-streaming-message` for per-bubble isStreaming + retry and `loading-indicator`
  for the pre-first-token typing state. Ships a full `example`: the client component
  plus the Next.js `POST /api/chat` route returning
  `streamText(...).toUIMessageStreamResponse()`. The brief points at the
  higher-level `<Conversation>` shell as the no-frills alternative.

  Recipe catalog: 23 → 24. Surfaced in the spec-driven docs showcase. No breaking
  changes.

- 2f7586f: feat(dnd, kanban): composable drag-and-drop primitives + Kanban + opt-in reorder for DataTable rows and Tree top-level nodes

  Adds shared DnD infrastructure that hex-core compounds opt into, plus a canonical Kanban consumer. Designed so Kanban, sortable card lists, DataTable row reorder, and Tree node reorder all share the same `@dnd-kit` foundation — no per-feature DnD code.

  **New components (`@hex-core/components`):**
  - **`<DndProvider>`** — root context with sensible sensor defaults (PointerSensor + KeyboardSensor for built-in keyboard a11y, closestCenter collision).
  - **`<SortableList items renderItem onChange>`** — turnkey single-list wrapper. Defaults to vertical strategy; accepts `"vertical" | "horizontal" | "rect"`.
  - **`useSortableItem(id)`** — headless hook returning `{ setNodeRef, attributes, listeners, style, isDragging }` for advanced consumers (DataTable rows, Tree nodes, custom layouts).
  - **`<Kanban>` + `<KanbanColumn>` + `<KanbanCard>`** — headless Kanban board. Drag cards within columns + across columns. Consumer keeps state as `{ id, title, cardIds }[]`; `onChange` fires with the new shape after every drop. Columns are static in v1.
  - Re-exports: `arrayMove`, `verticalListSortingStrategy`, `horizontalListSortingStrategy`, `rectSortingStrategy`.

  **Existing components, opt-in additions:**
  - **`<DataTable>`** gains `reorderableRows?: boolean` + `onRowReorder?: (orderedIds: string[]) => void` + `getRowId?: (row, index) => string`. When enabled, a leading drag-handle column is added; rows reorder via mouse or keyboard. Throws a clear error if `reorderableRows={true}` without `getRowId` (TanStack's default index id breaks DnD).
  - **`<Tree>`** gains `reorderable?: boolean` + `onNodeReorder?: (next: TreeNode[]) => void`. Top-level (root) nodes only — nested children are not individually reorderable in v1 (cross-parent semantics deferred to v2). Drag handle is its own focusable button so the existing tree keyboard nav (Space/Enter) is unchanged.

  **Heavy peers (~43 KB gzip, all optional):**
  - `@dnd-kit/core@^6.3.1` (~30 KB)
  - `@dnd-kit/sortable@^10.0.0` (~10 KB)
  - `@dnd-kit/utilities@^3.2.2` (~3 KB)

  CLI heavy-peer prompt (shipped in PR #120) auto-prompts on `hex add kanban` / `hex add dnd`.

  **New recipe (`@hex-core/registry`):**
  - `kanban-board` — spec-driven blueprint with persistence + a11y checklist.

  **Schema (`@hex-core/registry`):** no schema changes (reuses the `heavyPeer` field added in PR #120).

## 0.6.0

### Minor Changes

- e5d120e: feat(recipes): chatbot recipe — wires Phase 3 hooks end-to-end

  New `component`-kind recipe (`chatbot`) that composes the AI Kit Phase 3 hooks
  with the chat primitives into a working streaming chatbot — the end-to-end proof
  that `useAIChat` + `useStreamingMessage` drop into a real UI.

  Steps: `use-ai-chat` (model wiring + composer slice) → `message-list` / `message`
  → `markdown` (streaming-safe assistant rendering) → `composer`, with
  `use-streaming-message` for per-bubble isStreaming + retry and `loading-indicator`
  for the pre-first-token typing state. Ships a full `example`: the client component
  plus the Next.js `POST /api/chat` route returning
  `streamText(...).toUIMessageStreamResponse()`. The brief points at the
  higher-level `<Conversation>` shell as the no-frills alternative.

  Recipe catalog: 23 → 24. Surfaced in the spec-driven docs showcase. No breaking
  changes.

### Patch Changes

- e5d120e: fix(components): normalize interaction states and size scales

  Brings 49 components to one consistency bar — the interaction-state matrix
  (canonical focus rings incl. `ring-offset-2`, `transition-all` with duration +
  ease, menu `hover:` paired with every `focus:`, `active:scale-[0.98]`, complete
  `disabled:` pairs) and the two canonical size families.

  **Size scales (the minor bit):** `loading-indicator`, `stepper`, and `timeline`
  rename their `md` size key to `default` and add an `lg`. `default` inherits the
  previous `md` rendering, so any component used without an explicit `size` looks
  identical; `lg` is purely additive. If you set it explicitly, update
  `size="md"` → `size="default"` on these three.

  The rest are pure visual/interaction fixes (no API change) across diagram
  primitives, study-card surfaces, menus/overlays, nav controls, and page blocks.
  No new dependencies.

## 0.5.2

### Patch Changes

- ee2b71d: feat(hooks): AI Kit Phase 3 — useAIChat + useStreamingMessage

  Phase 3 of the AI Kit roadmap (Theme H). Phases 1 + 2 shipped 11 components + a
  native streaming-Markdown primitive but nobody could wire them to a model — no
  hook layer. This adds two SDK-agnostic hooks and makes the previously-empty
  `hook` registry category load-bearing.

  **`useAIChat()`** — thin adapter over AI SDK v5's `useChat`:
  - Normalizes `message.role` to Hex's `Role` enum (`user` | `assistant` | `system` | `tool`)
  - Concatenates `UIMessage.parts` text fragments into a `content` string for the default `<Message>` render path while preserving the raw `parts` for advanced rendering (tool calls, reasoning, citations)
  - Manages local input state (AI SDK v5 no longer owns this) and exposes a `composer` slice that spreads directly onto `<Composer {...chat.composer} />`
  - Maps SDK's `regenerate()` → `reload()` to match Phase 1's `MessageActions` convention
  - Status enum matches the SDK: `"ready" | "submitted" | "streaming" | "error"`

  **`useStreamingMessage(chat, messageId)`** — per-bubble helper. Derives "is this
  message still streaming?" (true only for the last assistant message while
  chat is submitted/streaming) plus convenience `abort` / `retry` wrappers.

  **Catalog:** 183 → 185 items. The `hook` category now contains 2 entries
  (was empty); category enum stays unchanged.

  **Heavy peer:** `@ai-sdk/react` is registered as a `heavyPeer` in the schema
  (bundle cost ~18KB gzipped) so the CLI shows an opt-in prompt before installing.
  Externalized in tsup config — consumers who never import `useAIChat` don't pay
  for it. Verified against the docs bundle: zero AI SDK content in chunks.

  No breaking changes. Next: LangChain + Mastra adapters as separate hooks (same
  return shape), then a chatbot recipe composing `useAIChat` + `Composer` +
  `MessageList`.

## 0.5.1

### Patch Changes

- 7a60fce: feat(blocks): catalog backfill — 13 sections + 4 page-recipes (closes strategy doc)

  Final backfill round from the page-system strategy. Thirteen new presentational,
  theme-driven section blocks — each with schema + render test, content via
  `ReactNode` slots:

  **Marketing (1)** — `MarketingBento`: asymmetric bento feature layout
  (distinct from the symmetric `marketing-feature-grid`).

  **App (3)** — closes the list family:
  - `AppStackedList` — labeled item list (members, inbox) — distinct from `app-data-table`
  - `AppGridList` — grid variant of stacked-list
  - `AppFeed` — chronological activity timeline, grouped by day

  **Commerce (9)**:
  - `CommerceCategory` — category preview cards
  - `CommerceCategoryFilters` — filter sidebar with native `<details>` collapse (no JS)
  - `CommerceStoreNav` — storefront top nav with mobile menu (`"use client"`)
  - `CommerceProductFeatures` — PDP feature spotlight (`alternating` / `grid` variants)
  - `CommerceQuickview` — quickview body composable into Dialog/Sheet
  - `CommerceIncentives` — value-prop band (free shipping, returns)
  - `CommercePromo` — featured-deal banner (`image-left` / `image-right` / `overlay`)
  - `CommerceOrderSummary` — read-only order detail card
  - `CommerceOrderHistory` — customer order history table with empty state

  Plus four new page-recipes (`kind: "page"`):
  - `order-page` (ecommerce) — order confirmation page
  - `checkout-page` (ecommerce) — checkout layout
  - `pricing-page` (landing) — dedicated pricing page (hero + tiers + faq + cta)
  - `product-page` (ecommerce) — PDP (detail + features + reviews)

  **Catalog: 30 → 43 blocks** (6 auth + 15 marketing + 8 app + 14 commerce). Page-recipes
  4 → 8. New blocks excluded from the per-component visual loop (composed page-sections —
  same business-logic rationale as the prior 18). No breaking changes.

- 09a1db3: feat(blocks): marketing backfill — 6 sections + about-page recipe

  Backfill batch from the page-system strategy. Six new presentational,
  theme-driven marketing sections — each with schema + render test, content via
  `ReactNode` slots (no icon set bundled):
  - `MarketingStats` — big-number tiles for "by the numbers" bands (distinct
    from `app-stats`: no change deltas, larger typography)
  - `MarketingFaq` — composed from Accordion (`single` or `multiple` open)
  - `MarketingTeam` — team grid with avatar/name/role/bio/social slots
  - `MarketingNewsletter` — heading + caller-supplied form + disclaimer, in
    centered or split layout
  - `MarketingContact` — heading + optional details column + caller-supplied
    form, in split or stacked layout
  - `MarketingContent` — blog/content card grid with optional href, image, meta

  A new `about-page` page-recipe (kind `page`, pageType `landing`) composes
  header → hero → team → stats → content → contact → footer so an LLM or
  `hex recipe add about-page` scaffolds a credibility-first About page.

  Brings the block catalog to **30 blocks total** (6 auth + 14 marketing + 5 app
  - 5 commerce).

## 0.5.0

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

- b28f8ee: refactor(recipes)!: rename the `app-shell` recipe to `layout-starter`

  The new `app-shell` **block** (an application layout frame) takes the canonical
  `app-shell` slug, so the legacy `app-shell` **recipe** — which is really a bundle
  of twelve layout primitives — is renamed to `layout-starter`. This keeps slug
  discovery (CLI `hex add` / `hex recipe add` and MCP `get_component` /
  `get_recipe`) unambiguous: "app shell" now resolves to the component an agent
  expects, and the primitives bundle reads as what it is.

  Breaking: `hex recipe add app-shell` is now `hex recipe add layout-starter`.

### Patch Changes

- b28f8ee: feat(motion): Phase 2 popular-animation catalog — 15 wrappers + landing-hero recipe

  Adds 15 opinionated wrapper components to `@hex-core/motion`, all built on the Phase 1 engine. Every wrapper is a registry item; consumers reach them via `npx @hex-core/cli add <slug>` (which records the npm peer) or by importing the named export directly.

  **Wrappers**
  - Entry/exit (5): `FadeIn`, `SlideIn`, `ScaleIn`, `BlurIn`, `Pulse`
  - Composing (4): `Bounce`, `Shine`, `Stagger`, `RevealOnScroll`
  - Clock-driven (3): `CountUp`, `Typewriter`, `Marquee`
  - State-aware (3): `Shake`, `Parallax`, `PageTransition`

  The skeleton-sweep wrapper is named `Shine` (slug `shine`) to avoid colliding with the
  existing AI `shimmer` streaming-text component — both keep their own registry slug.

  **Engine extensions**
  - `AnimateProps.filter` for blur (and any other CSS filter) animations
  - New `useTween(from, to, transition)` hook — numeric interpolator driven by the active `MotionConfig` clock; powers `<CountUp>` and is exported for consumers
  - Wrappers ship through the package barrel — `import { FadeIn } from "@hex-core/motion"`

  **Registry / MCP / CLI**
  - 26 motion items total (11 Phase 1 + 15 Phase 2). MCP `search_components(category:"motion")` now lists all of them.
  - Contract test pins every motion slug; renames or removals fail loudly in CI.
  - CLI `add <slug>` works unchanged — schema-only items install the npm peer and print next-step hints.

  **Recipe**
  - `landing-hero` — composes FadeIn / SlideIn / ScaleIn / Stagger / CountUp around `<Container>` / `<Stack>` / `<Button>`. Demonstrates the catalog without any custom Motion JSX.

  **Docs**
  - New `Catalog` section on `/docs/motion` linking each wrapper to its component page.
  - 15 live demos under `/docs/components/<slug>` — registered in `apps/docs/src/lib/demos.tsx`.
  - `hex-core-motion` SKILL.md gains a Catalog table for AI agent decision making.

  No breaking changes; Phase 1 surface (`Motion`, `Presence`, `<Timeline>`, `useAnimate`, etc.) is untouched.

- b28f8ee: fix(recipes): ecommerce discoverability + page-recipe assembly guidance

  Manual-QA follow-ups for the page-recipe system:
  - `resolve_spec` now matches natural ecommerce phrasing — "online store", "store",
    and "shop" surface `storefront-page` and the commerce blocks (added store/shop
    synonyms to the storefront recipe and commerce block tags). Previously these
    returned nothing.
  - Each page recipe's `layout` brief now states the per-block import convention
    (`@/components/ui/<section.block>`) so an agent/developer knows how to wire the
    installed section files together.

## 0.4.1

### Patch Changes

- 71ba05c: feat(cli): close 6 AI-onboarding gaps from real-session feedback

  Wires Hex Core discovery into the touchpoints AI agents actually hit:
  `hex init`, `hex add`, `hex doctor`, and `hex skills`.

  **`hex add` nudges**
  - New `--pack layout` shortcut installs `container` + `stack` + `cluster` + `grid` + `spacer` + `empty` in one call.
  - "Related primitives you might want next" line — driven by each schema's `ai.relatedComponents`, validated against `registry/items/` so a schema typo can't reach the user as a `hex add stacks` recommendation. Capped at 8 with a `(+N more)` indicator when truncated.
  - "You added N primitives but no layout primitives" nudge when ≥3 interactive primitives install without any layout primitive on disk.

  **`hex doctor --layout`**

  Two new info-only scans on the consumer's source tree:
  - **Installed-but-unused** — `<Card>` is in `components/ui/` but no source file renders it, suggesting the agent rolled raw `<div>`s instead of composing. Detects both JSX usage and renamed-import paths (`Card as Surface`).
  - **Hand-rolled patterns** — `space-y-*` chains (≥3 per file), breakpoint `grid-cols-*` variants, dashed empty-state divs, hand-rolled `<ol>` timelines, `rounded-full border text-xs` badge spans. Severity `info` only — never fails the gate.

  Reuses a shared `walkSourceFiles` helper that skips heavy dirs (`node_modules`/`dist`/`build`/`out`/`coverage`/`target`) plus any dotfile dir blanket.

  **Studio discoverability**
  - `hex init` writes `studio: "https://hex-core.dev/studio"` into `hex.config.json`.
  - Post-init line: `Theme tweaking: hex-core.dev/studio — copy the payload back into your AI session.`

  **`@hex-core/mcp` wiring (opt-in)**

  `hex init --mcp` creates `.mcp.json` at the repo root (Claude Code's project-scope convention) or merges into `.cursor/mcp.json` / `.continue/config.json` when present. Read-merge-write — never clobbers existing `mcpServers` entries; reports `alreadyConfigured` when `hex-core` is already wired. Malformed JSON surfaces the file path so the user can fix it instead of being silently swallowed.

  Default OFF: `.mcp.json` is commit-tracked and auto-loaded, so the write requires explicit `--mcp` opt-in.

  **Skill discovery nudges**

  New `printSkillsHint()` helper detects `.claude/skills/hex-core-*/SKILL.md` and prints "ask your AI session to invoke the hex-core-overview skill". Wired into `add`, `init`, `recipe` (silent when no Hex Core skills present) and `skills` (always — the skills were just placed).

  **`app-shell` recipe**

  New `hex recipe add app-shell` starter bundles 12 foundation primitives (`container`, `stack`, `cluster`, `grid`, `spacer`, `empty`, `card`, `separator`, `badge`, `tag`, `timeline`, `breadcrumb`) with a checklist that nudges composition over hand-rolled utility chains. Recipe count goes from 13 to 14.

  **Tests**

  24 new unit tests across `post-install`, `mcp-config`, `walk-sources`, plus extensions to `add`, `doctor`, and `init`. CLI test suite: 265/265 pass.

## 0.4.0

### Minor Changes

- 398bc7d: feat(motion): introduce `@hex-core/motion` — UI animation primitives + deterministic timeline composer

  New top-level package inspired by Motion (motion.dev) for the React API and Hyperframes for the deterministic, agent-authorable timeline. Two layers, one package:
  1. **UI animation primitives** — `Motion.div/span/button/...` declarative factory, `<Presence>` for exit-aware unmounts, `useAnimate` imperative hook, `useMotionValue` / `useScroll` / `useInView`, `variants()`, `<MotionConfig>`. Honors `prefers-reduced-motion` automatically.
  2. **Timeline composer** — `<Timeline duration><Scene start duration><Clip target from to easing/></Scene></Timeline>`, imported from `@hex-core/motion/timeline`. Pure `composeTimeline()` resolver guarantees same JSX in → identical `ClipDescriptor[]` out. Pause / seek / resume map to WAAPI `pause()`/`currentTime=`/`play()`.
  3. **Optional Motion adapter** at `@hex-core/motion/adapters/motion`, peer-installs `motion@^11` for layout/FLIP and gestures (lazy import, friendly error if missing).

  **Engine**: zero peer-dep WAAPI core (`element.animate()`) with an injectable `Clock` for deterministic tests (`manualClock(0)`). Compositor-friendly props only (transform/opacity/color). Token-aware easings: `linear | standard | emphasized | decelerate | accelerate | bounce`.

  **Registry impact**: 11 new motion items (`motion`, `presence`, `transition`, `variants`, `use-animate`, `use-scroll`, `motion-timeline`, `scene`, `clip`, `track`, `motion-pro`). New `motion` value in `categoryEnum`. Build script (`scripts/build-registry.ts`) refactored to support schema-only roots — packages whose runtime ships from npm rather than copied source files. CLI `add motion` works without code changes; consumers get `pnpm add @hex-core/motion`.

  **MCP**: `search_components(category: "motion")` now valid. Contract tests pass unchanged.

  **Recipe**: new `intro-sequence` recipe demonstrates `motion-timeline` + `scene` + `clip` orchestrating existing primitives (`container`, `stack`, `button`).

  **Skill**: 9th SKILL.md (`hex-core-motion`) explains the decision tree (Motion vs MotionPro vs Timeline), token easings, and common mistakes.

  **Naming**: motion's timeline registry slug is `motion-timeline` (NOT `timeline`) so it doesn't collide with the existing chronological-event `timeline` component primitive.

  No breaking changes to existing packages.

## 0.3.5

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

## 0.3.4

### Patch Changes

- d67fa60: feat(ai): 5 new AI Elements components + CLI heavy-peer prompt

  Closes the AI Elements parity gap from 13/40 → 18/40 by adding the Code, Voice, and Workflow categories. Each component is a thin headless wrapper around an opt-in engine declared as a heavy peer dep.

  **New components (`@hex-core/components`):**
  - **`Terminal`** — xterm.js wrapper. Headless data flow: pass `output` (diffed against prior render), receive typed bytes via `onInput`. Peer: `@xterm/xterm@^5.5.0` (~150 KB gzip).
  - **`Canvas`** — reactflow node-graph canvas for agent workflows / RAG document graphs. Default Background + Controls; slot for MiniMap and Panels. Peer: `reactflow@^11.11.0` (~80 KB gzip).
  - **`AudioPlayer`** — wavesurfer.js playback control with play/pause + waveform progress + duration. Peer: `wavesurfer.js@^7.8.0` (~50 KB gzip, shared with AudioWaveform).
  - **`AudioWaveform`** — standalone non-interactive waveform display for voice-message previews and recording indicators. Peer: `wavesurfer.js@^7.8.0`.
  - **`Diagram`** — Mermaid renderer for AI-emitted flowcharts / sequence / class diagrams. Engine sanitizes SVG via `securityLevel: "strict"`. Peer: `mermaid@^11.0.0` (~700 KB gzip).

  **CLI heavy-peer flow (`@hex-core/cli`):**

  `hex add <component>` now detects heavy peer deps declared in the registry and prompts before installing. Single batched UX for multi-component installs:

  ```
  This sprint installs 2 components with heavy peer dependencies:

    → @xterm/xterm@^5.5.0  (~150 KB gzip)  for terminal
       Renders the terminal grid + handles input/output
    → mermaid@^11.0.0      (~700 KB gzip)  for diagram

    Total: ~850 KB gzip added to your bundle.

  Install now? [Y/n]:
  ```

  `--yes` skips the prompt. `--no-install` prints the manual install command. Decline keeps the component source on disk so you can install the peer later.

  **Schema (`@hex-core/registry`):**

  New `dependencies.heavyPeer` array on `dependencySchema`: `{ name, version, bundleKbGzip?, reason? }[]`. Optional — existing schema files don't need changes.

  All 5 components ship as optional peers in `@hex-core/components/package.json` (peerDependenciesMeta.optional: true), mirroring the existing pattern for vaul/sonner/cmdk.

- b1b9099: feat(artifacts): hierarchy-family diagram primitives — MindMap, TreeMap, OrgChart, Sunburst, Dendrogram

  Introduces a new `artifacts/` top-level category for typed React diagram primitives. This batch ships the **hierarchy core** — five primitives that all share a single small optional peer (`d3-hierarchy`, ~3 KB gzip), with Sunburst additionally using `d3-shape` for arc paths.

  **New components (`@hex-core/components`):**
  - **`MindMap`** — typed React mind map with radial or horizontal layout. Pass a hierarchical `root` node; the component lays out children using d3-hierarchy's tree layout. No Mermaid string DSL required.
  - **`TreeMap`** — squarified treemap where each leaf's area is proportional to its `value`. Supports `tile: "squarify" | "binary" | "slice-dice"` and depth- or value-based coloring.
  - **`OrgChart`** — top-down organizational chart with collapsible subtrees. Each node renders as a rounded card; click any node with children to fold its subtree behind a `+N` badge. Supports `defaultExpandedDepth` for initial state.
  - **`Sunburst`** — radial hierarchy by value with click-to-zoom drill-down. Each ring is a deeper level of the tree; segment angles are proportional to summed values. Click the center to zoom back out.
  - **`Dendrogram`** — clustering tree where every leaf sits at the same depth (the visual signature of taxonomies, phylogenetic trees, hierarchical-clustering output). Supports horizontal/vertical orientation and step/diagonal links.

  All five follow the established heavy-peer pattern from `Canvas` / `Diagram`:
  - Lazy `import("d3-hierarchy")` on mount; placeholder `<div data-hex-<name>-loading />` until resolution
  - Optional peer dependency with `peerDependenciesMeta.optional: true`
  - CLI's `hex add <name>` flow prompts before installing the d3 modules
  - Typed React-prop API (no string DSL) so consumers can drive the diagram from application state
  - SVG output with `role="img"` + `<title>` + `<desc>` for screen readers

  **Schema (`@hex-core/registry`):**
  - `categoryEnum` gains a new `"artifact"` value alongside the existing `"primitive" | "component" | "block" | "ai" | …` set.
  - `internalDepToSlug` now accepts `"artifacts/…"` paths in addition to `components/`, `primitives/`, and `blocks/`.

  **MCP server (`@hex-core/mcp`):**
  - The `search_components` tool's `category` filter enum now matches the registry enum (adds `"artifact"`). Without this, `search_components({ category: "artifact" })` would reject at the Zod boundary even though the items exist in the registry.

  **Where to place them:**

  `packages/components/src/artifacts/` — a new top-level category sibling to `primitives/`, `components/`, and `ai/`. Keeps general-purpose visualizations out of the `ai/` folder (whose schemas are tuned for agent-output semantics) and gives the next batches (Flow, Relational, Time) a natural home.

## 0.3.3

### Patch Changes

- 39a5c92: fix(cli): ship sibling/shared variants files, read version from package.json, surface broken internal deps

  `@hex-core/cli@0.3.1` had three issues a fresh-project user hit on day one. This patch addresses all of them and adds a verification sweep so the same class of bug stops slipping through.

  **`@hex-core/cli`** (patch):
  - **`hex add button` now compiles.** Previously the CLI wrote `button.tsx` but not its sibling `button-variants.tsx`, so consumer projects failed with `Module not found: Can't resolve './button-variants'`. The registry build now auto-discovers sibling `*-variants.{ts,tsx}` files, cross-package variants imports (e.g. `pagination → button-variants`), and `_shared/*` files referenced by component sources, and bundles them into each registry manifest. Five components were affected: `button`, `pagination`, `grid`, `cluster`, `stack`.
  - **`hex --version` now reports the real version.** The flag was hardcoded to `"0.1.0"` and had drifted across six releases. The CLI now reads `version` from its own `package.json` at runtime via `fileURLToPath(import.meta.url)`, so the printed version always matches the installed package.
  - **Broken internal deps now warn instead of silently dropping.** `internalDepToSlug` accepts only the 3-segment path form (`primitives/<slug>/<slug>`); bare slugs returned `null` and were silently skipped, leaving `loading → skeleton`, `toggle-group → toggle`, and `form → label` with unresolvable imports. Those three schemas are now corrected, and `installOne` prints a visible warning when it sees a malformed dep so future authoring drift surfaces immediately.
  - **Import rewriter** gained two rules for sibling-variants paths (`./button-variants` and `../../primitives/<dir>/<dir>-variants`), with six new unit tests covering the patterns.
  - **README**: the unscoped-`hex-core` collision warning is promoted above Quickstart and reformatted as a `> [!WARNING]` GitHub admonition so first-time readers can't miss it.

  **`@hex-core/components`** (patch):
  - `loading.schema.ts`, `toggle-group.schema.ts`, `form.schema.ts` updated to use the canonical `primitives/<slug>/<slug>` form for internal deps, matching the convention already used by `data-table`.

  **`@hex-core/registry`** (patch):
  - All 77 component manifests regenerated. New `verify-add-all.ts` script runs `hex add <slug>` against every component in an isolated temp dir and asserts each `@/...` import resolves to a written file — caught the three bare-slug regressions above and is now part of the toolkit for future releases.

## 0.3.2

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

## 0.3.1

### Patch Changes

- 00e0344: feat(registry,tokens,mcp): intent metadata — variant useWhen, structured antiPatterns, semantic tokens

  Phase 2 of the AI-native moat. The schemas already described **shape**
  (`variant: "default" | "outline"`); now they describe **intent** —
  when each value is the right choice, what NOT to do, and which
  semantic role each token plays. LLMs picking between Button variants no
  longer fall back to whatever shadcn's docs taught their training data;
  they read hex-core's posture from the schema.

  ### `@hex-core/registry`
  - **`variantValueSchema.useWhen?: string`** — per-value intent sentence
    ("secondary actions next to a primary CTA"). Optional so existing
    schemas parse; every shipped `*.schema.ts` should populate it.
  - **`aiHintSchema.antiPatterns?: AntiPattern[]`** — structured anti-pattern
    channel:
    ```ts
    { mistake: "Using a Slider with min=0/max=1 to represent on/off",
      insteadUse: "switch",
      why: "Slider semantics are 'continuous range'..." }
    ```
    `insteadUse` MUST be a registry slug, so MCP can follow the link and
    return the suggested alternative as a real registry entry. The
    free-form `commonMistakes: string[]` stays for back-compat.
  - **`usageExampleSchema.composition?: string[]`** — tags the surrounding
    context an example demonstrates (`["dialog", "destructive", "confirm"]`
    for a delete-confirm Button, `["form", "form-action"]` for a submit
    pair). MCP search ranks by tag overlap.
  - **`semanticTokenEntrySchema` / `semanticTokenSetSchema`** — the new
    intent-layer schema for the parallel `defaultSemanticTokens` map.
  - New types exported: `AntiPattern`, `VariantValue`, `SemanticTokenEntry`,
    `SemanticTokenSet`.

  ### `@hex-core/tokens`
  - **New: `defaultSemanticTokens`** — a curated `SemanticTokenSet` over
    the raw `defaultTheme` palette, with entries like
    `button.destructive.bg → { value: "{color.destructive}", useWhen:
"irreversible actions: delete, archive, deactivate, leave, force-quit" }`.
    Each entry references the underlying token by `{name}` syntax so
    swapping the underlying theme automatically shifts every semantic
    entry. ~20 entries spanning button, surface, form, feedback, shape,
    and motion intents.

  ### `@hex-core/mcp`
  - **New tool: `describe_intent(name)`** — returns variant useWhen +
    structured antiPatterns + the slice of `defaultSemanticTokens`
    prefixed by the component name. Use BEFORE generating JSX; prevents
    the canonical LLM mistakes (picking destructive for non-destructive,
    picking Slider for booleans, etc.).
  - **New tool: `search_compositions(tags, limit)`** — returns examples
    whose `composition` tags overlap the query. `["dialog", "destructive",
"confirm"]` returns the canonical AlertDialog-with-delete-Button
    composition, not a bare `<Button variant="destructive">`. Ranked by
    overlap count.
  - Contract test extended from 9 → 11 assertions covering both new tools
    end-to-end via the MCP SDK Client.

  ### Component schemas (initial enrichment)

  `button`, `dialog`, `slider`, `switch`, `card` — all six variant arrays
  populated with `useWhen`, all five with structured `antiPatterns`, all
  five with `composition`-tagged examples. Roll-out continues per future
  PR; the schema is back-compat so unenriched components still parse.

  **Migration:** none. All new fields are optional, the runtime JS
  contract is unchanged. Consumers reading `aiHintSchema.commonMistakes`
  keep working; consumers wanting structured anti-patterns read
  `aiHintSchema.antiPatterns` instead. Existing MCP clients keep working;
  new clients can opt into `describe_intent` / `search_compositions` for
  the richer intent payload.

  **Cascade (informational, not a separate decision):** this changeset
  deliberately bundles three minors. The Changesets cascade rule then
  auto-bumps `@hex-core/cli`, `@hex-core/components`, `@hex-core/payload`,
  `@hex-core/themes`, and `docs` to patch — five additional publishes for
  a total of eight. Budget that into release timing. Each cascade bump
  ships the same source code with a new dependency-pin range; no
  behavioral change.

## 0.3.0

### Minor Changes

- b9a072d: feat(registry): per-category token schemas + typed `StrictTokenSet` (Theme B follow-up)

  Adds compile-time category guarantees on top of the runtime validation that already shipped in `strictTokenSetSchema`. Closes the ROADMAP item: _"Formal `TokenSet` Zod schema (strict typed token categories vs. current loose `z.record(string, unknown)`)."_ Unblocks the Theme B success signal — community-authored themes on npm under `@hex-theme/*`.

  **New per-category schemas + types** (12 categories — one per `tokenTypeEnum` member):

  ```ts
  import {
  	colorTokenSchema,
  	type ColorToken,
  	dimensionTokenSchema,
  	type DimensionToken,
  	radiusTokenSchema,
  	type RadiusToken,
  	spacingTokenSchema,
  	type SpacingToken,
  	fontTokenSchema,
  	type FontToken,
  	fontWeightTokenSchema,
  	type FontWeightToken,
  	durationTokenSchema,
  	type DurationToken,
  	cubicBezierTokenSchema,
  	type CubicBezierToken,
  	numberTokenSchema,
  	type NumberToken,
  	shadowTokenSchema,
  	type ShadowToken,
  	gradientTokenSchema,
  	type GradientToken,
  	opacityTokenSchema,
  	type OpacityToken,
  	tokenSchema, // discriminated union over all 12
  } from "@hex-core/registry";

  function paintBackground(c: ColorToken) {
  	/* … */
  }
  // paintBackground(theme.tokens.light.primary) ← OK at compile time
  // paintBackground(theme.tokens.light.radius)  ← compile error: RadiusToken not assignable
  ```

  **Tightened `strictTokenSetSchema`:** the previous version was a `tokenSetSchema.refine(...)` that left the inferred type as `Record<string, TokenValue>` (loose). The new version uses `z.object({...}).catchall(tokenValueSchema)` so each canonical slot (`background`, `primary`, `radius`, etc.) is pinned to its expected category at the type level, while extra slots still accept any `TokenValue`.

  ```ts
  const strict = strictTokenSetSchema.parse(input);
  strict.primary.type; // narrows to "color" (was: tokenTypeEnum)
  strict.radius.type; // narrows to "radius"
  strict["space-4"]; // TokenValue (catchall — any category)
  ```

  **New types:** `StrictTokenSet`, `StrictTheme` (already-existing `strictThemeSchema` now infers the tighter type).

  ### Behavior changes

  **Runtime contract is stricter at canonical slots.** The old refinement only validated key presence — a theme could legally place a non-color token in a color slot like `primary`. The new schema enforces category at every required slot (e.g. `primary` rejects if `type !== "color"`, `radius` rejects if `type !== "radius"`). All 3 OSS preset themes (default, midnight, ember) and any theme where canonical slots already used the conventional category parse identically under both versions; themes that miscategorized canonical slots will now reject (intended behavior).

  **Affected callers:** community theme authors validating via `strictTokenSetSchema.safeParse` may see new errors on previously-passing data if they had miscategorized any required slot. The fix is to use the correct token category — e.g. `primary` must be a `colorTokenSchema`-shaped value, not a `radiusTokenSchema`-shaped one.

  **Validation issue shape changed.** The old `.refine()` returned a single combined error message: _"Theme is missing one or more required tokens. Required colors: …"_. The new `z.object` produces N issues — one per missing or miscategorized required slot — with `path` pointing at the offending key. Consumers iterating `result.error.issues[*].path` get richer per-field info; consumers matching on the old combined string must migrate to iterate `issues`. No internal `@hex-core/*` package depended on the old string.

  **Migration:** zero for the common path. `tokenSetSchema` (loose) and `strictTokenSetSchema` (now-typed) are both still exported. Consumers using `safeParse` are unaffected unless they were depending on the lax-category behavior at canonical slots; consumers reading specific slots (`theme.primary.value`) get tighter inferred types automatically. Discriminated-union exhaustiveness checking on `token.type` works via either `tokenSchema` (preferred) or `tokenValueSchema` (existing).

## 0.2.1

### Patch Changes

- c8a4d52: Fix: published tarballs now correctly pin workspace dependencies.

  Previous releases of `@hex-core/components`, `@hex-core/cli`, and `@hex-core/mcp` shipped `"@hex-core/registry": "workspace:^"` literal in the tarball's `dependencies`, breaking every consumer outside a pnpm workspace with `npm error code EUNSUPPORTEDPROTOCOL`. `@hex-core/tokens` shipped a similar literal for its registry dependency.

  Root cause: `scripts/publish-local.sh` used `npm publish`, which uploads tarballs as-is. Switched to `pnpm publish`, which rewrites `workspace:^` → pinned `^X.Y.Z` automatically.

  `@hex-core/registry` has no workspace dependencies and was not affected, but is bumped to keep the family in lockstep and simplify the release narrative.

  After this release, `npm install @hex-core/components` (and the other published packages) succeeds in any consumer project regardless of package manager.

- 6c8c141: Theme A — WCAG 2.2 AA accessibility compliance.

  Major bump on `@hex-core/components` and `@hex-core/tokens` — there are user-observable behavior and visual changes (see Migration). Everything else is additive or covered by the audit gate.

  ### Migration
  - **Dark `--destructive` lightened, `--destructive-foreground` flipped to dark** across all three theme presets (default / midnight / ember). Required so destructive surfaces and destructive text both pass WCAG 2.2 AA in dark mode. Visual diff: previously a deep red (`hsl(0 62% 30%)`) with white text, now a coral red (`hsl(0 75% 65%)`) with dark text (`hsl(0 75% 15%)`). Consumers who painted `--destructive-foreground` on a _non-destructive_ surface in dark mode (uncommon — most use it inside destructive buttons / alerts) will see dark text instead of white and need to point those surfaces at `--foreground` instead.
  - **`ScrollArea` viewport is now keyboard-focusable by default** (`viewportTabIndex={0}`). Apps that wrap purely decorative content in ScrollArea will see a new tab stop. Pass `viewportTabIndex={-1}` to opt out — the prop is the new opt-out surface and is documented in `scroll-area.schema.ts`.
  - **`CommandSeparator` is no longer the cmdk primitive.** It now renders as `<div role="none" data-cmdk-separator="">` so it can sit inside `CommandList` (`role="listbox"`) without violating ARIA's required-children rule. The `data-cmdk-separator` attribute is preserved for selector compatibility, but anyone reading cmdk's _internal_ Separator state (rare) will need to update.
  - **`DataTable` accessible label prop renamed `ariaLabel` → `aria-label`** (kebab-case quoted prop) to match the convention used elsewhere in Hex UI. This was introduced earlier in the same PR cycle and never shipped publicly, but call it out for anyone tracking pre-release branches.
  - **`Dialog` overflow handling now uses an inner scroll container** (`scrollable={true}` is the default). Long content scrolls inside the focus trap; the close button stays anchored to the (non-scrolling) outer panel. Consumers who previously relied on DialogContent itself being the scroll container (custom `overflow-*` className overrides) should pass `scrollable={false}` and manage scroll themselves — `CommandDialog` does this internally.

  ### Additive changes

  `@hex-core/components`
  - `Combobox`: new `aria-labelledby` prop. Trigger now wires `aria-controls` to a `useId`-stable id pointing at `CommandList`, gated on `open` so it's only set when the listbox is actually mounted.
  - `DataTable`: new `caption?: ReactNode` and `aria-label?: string` props. Previously the table shipped without a caption, leaving screen-reader users without context.
  - `DialogContent`: new `scrollable?: boolean` prop (default `true`). See Migration.
  - `Slider`: new `thumbLabels?: string[]` prop for per-thumb names. Single-thumb sliders auto-mirror the Root's `aria-label`; range sliders fall back to indexed `(N of M)` names if no `thumbLabels` is provided. A dev-mode warning fires when `thumbLabels.length !== value.length`.
  - `ScrollArea`: new `viewportTabIndex?: number` prop. See Migration.
  - `CommandSeparator`: rendered as a presentational div. See Migration.
  - `TableCaption`: now sets `caption-bottom` so the `<caption>` element sits below the table visually while remaining first in document order (announced first by screen readers).

  `@hex-core/tokens`
  - Light `--muted-foreground` tightened to ≥4.5:1 across all three themes.
  - Light `--destructive` darkened so destructive button text passes 4.5:1.
  - Dark destructive flip — see Migration.

  ### Repo
  - New `pnpm run a11y-audit` boots the docs prod build and runs axe-core (`@axe-core/playwright`) against every component demo in light + dark. Fails on critical/serious violations. Wired into CI; report uploaded as a workflow artifact. Hardened against banner-string drift, port collisions, and SIGTERM cancellation.
  - `CONTRIBUTING.md` gains an Accessibility section covering form-control labelling, contrast budget, composite-widget rules, and dialog overflow guidance.

## 0.2.0

### Minor Changes

- 07bea53: Theme B substrate — full custom-tokens surface across the OS.

  **`@hex-core/tokens`** now ships beyond color + radius:
  - Spacing scale (`--space-1` through `--space-16`)
  - Gap presets (`--gap-sm/md/lg`)
  - Control heights (`--control-height-sm/md/lg`)
  - Typography scale (`--text-xs` through `--text-3xl`)
  - Motion duration tokens (`--duration-fast/normal/slow`)

  Shared across the 3 theme presets via `themes/shared.ts`. `themeToTailwindConfig`
  now emits `spacing`, `fontSize`, `transitionDuration`, and `height` maps in
  addition to `colors` and `borderRadius`, so consumers wire the whole token set
  into Tailwind's `theme.extend` in one call.

  **`@hex-core/components`** — all 47 components migrated to read tokens via
  CSS-variable references. Fallbacks match prior Tailwind defaults, so consumers
  without a theme loaded see zero visual change. Override `--space-6` (etc.) in
  your `globals.css` and every component reflows.

  **`@hex-core/registry`** — adds `tokenSetSchema`, `strictTokenSetSchema`,
  `strictThemeSchema`, plus `REQUIRED_COLOR_TOKENS` and `REQUIRED_RADIUS_TOKENS`
  constants. Strict variants validate that a theme defines the 19 color tokens +
  radius needed for components to render correctly. Existing `themeSchema` stays
  loose for runtime parsing.

  **`@hex-core/cli`** — adds `hex theme init` and `hex theme edit`:

  ```bash
  # scaffold globals.css from a preset (full token block, light + dark)
  pnpm dlx @hex-core/cli theme init --name midnight --out app/globals.css

  # override one or more tokens, scoped or both
  pnpm dlx @hex-core/cli theme edit \
    --file app/globals.css \
    --token "primary=240 50% 50%"
  ```

  114 unit tests cover the new surface (was 65 before).

## 0.1.0

### Minor Changes

- efcdb1b: Initial public release of Hex Core — AI-native component library with MCP-first distribution.
  - `@hex-core/components`: Radix UI + Tailwind components with machine-readable schemas
  - `@hex-core/registry`: Zod schemas and types for the component registry
  - `@hex-core/tokens`: Design token engine (HSL tokens, typography, themes)
  - `@hex-core/cli`: Install components and skills into your project
  - `@hex-core/mcp`: MCP server for component discovery and installation
