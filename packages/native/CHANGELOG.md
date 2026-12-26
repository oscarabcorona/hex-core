# @hex-core/native

## 0.1.2

### Patch Changes

- ad548c3: - `BottomSheet` slides up on every open. It used to slide once, when the screen loaded.
  - `Text` keeps the size of headings and other sized variants inside `Button`, `Card` and other containers that set a text size. Titles there can look bigger than before.
  - `Markdown` opens only `http`, `https`, `mailto` and `tel` links. Other links are shown as plain text.
  - Bold, italic, struck and linked words in `Markdown` take the size and color of the text around them.
  - Adding `native-composer` also adds the `Text` component it needs.
  - The schemas mark `value`, `checked` and their change handlers as required on `Checkbox`, `Switch`, `RadioGroup` and `Tabs`, and say which part takes `portalHost`.
- 4be67b2: - `Select`: `disabled` on the root turns the trigger off. It was announced as disabled but still opened.
  - `Message` documents `accessible`, and the `Markdown` examples set it to `false`. Without it, VoiceOver users could not reach a link in a reply.
- af6bf72: Outline `Button` uses `--border` in place of `--input`, which is now darker for fields.
- Updated dependencies [ad548c3]
- Updated dependencies [6e2712a]
  - @hex-core/registry@0.12.0

## 0.1.1

### Patch Changes

- d085349: Update dependencies to their latest releases. Native moves to React Native 0.88 and React 19.3 (Expo SDK 58), and its `AnimatedView` now has an explicit type, so its declaration no longer depends on React Native's private DOM types.
- e30c2f6: Build with tsdown (Rolldown + Oxc) and emit type declarations with TypeScript 7 instead of tsup. Every entry point and export is unchanged, and so is every `"use client"` boundary except two hooks that now correctly carry one. The published JavaScript is 0.5–20% smaller because JSDoc comments are no longer copied into `dist`. Two fixes come with it: `DrawerPortal` from `@hex-core/components` is now typed as vaul's `Portal` rather than `any`, and the `use-ai-chat` and `use-streaming-message` entries now ship the `"use client"` directive their sources declare (before, a Server Component could import them without an error until a hook ran).
- Updated dependencies [f2a62eb]
- Updated dependencies [e30c2f6]
  - @hex-core/registry@0.11.0

## 0.1.0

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

- Updated dependencies [c7d4ffb]
  - @hex-core/registry@0.10.0
