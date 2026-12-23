---
"@hex-core/tokens": minor
"@hex-core/components": minor
---

Move the prose-width tokens out of Tailwind's `--container-*` namespace.

`--container-sm/md/lg/xl` (33/40/50/66rem) are the reading widths behind the
`Container` primitive — but Tailwind v4 owns the same keys for its `max-w-*`
scale. `generateThemeCssV4` (and so `hex init`, `hex poc`, and the docs site)
emits raw tokens into an unlayered `:root`, which beats Tailwind's
`@layer theme` defaults, so every v4 consumer silently got `max-w-sm` = 33rem,
`max-w-md` = 40rem, `max-w-lg` = 50rem, `max-w-xl` = 66rem while `max-w-2xl`
stayed at 42rem.

The tokens are now `--container-prose-sm/md/lg/xl` — an extension of the
namespace rather than an override — and `Container` reads them (its `size`
prop is unchanged). A new test in `@hex-core/tokens` diffs every emitted
`:root` variable against Tailwind's own `theme.css`, so a future key
collision fails CI instead of shipping.

**Migration**

- Stylesheets referencing `var(--container-{sm,md,lg,xl})` should read
  `var(--container-prose-{sm,md,lg,xl})`. This is a silent width change, not a
  build error: under Tailwind v4 the old names now resolve to Tailwind's own
  24/28/32/36rem.
- `hex theme edit` callers targeting `container-md` now target
  `container-prose-md` (and so on for the other three).
- Tailwind v3 config output — `hex init` with a v3 target, MCP `get_theme`
  (`format: "tailwind"`) / `scaffold_project`, or `themeToTailwindConfig()` —
  renames `theme.extend.height["container-*"]` to `height["container-prose-*"]`.
- Regenerate `globals.css` with `hex init --overwrite` or
  `hex theme init --overwrite` — or `hex theme apply <preset>`, which rewrites
  only the `:root` / `.dark` bodies and leaves custom rules alone. `max-w-*`
  returns to Tailwind's defaults, so audit any layout that had been tuned
  against the widened values.
