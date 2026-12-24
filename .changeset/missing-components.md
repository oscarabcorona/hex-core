---
"@hex-core/components": minor
"@hex-core/registry": minor
"@hex-core/cli": minor
"@hex-core/payload": patch
"@hex-core/mcp": patch
---

Add 77 components: 71 core and 6 AI.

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
