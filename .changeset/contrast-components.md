---
"@hex-core/components": minor
"@hex-core/cli": patch
"@hex-core/payload": patch
"@hex-core/mcp": patch
---

- Fields, checkboxes, radios and an unchecked `Switch` follow the darker `--input` color. Their border gets darker on hover and focus; it used to get lighter.
- Outline `Button` and `Toggle`, `AlertDialogCancel`, `Stepper`, `Timeline`, `Plan`, `SkipNav`, `QRCode` and the empty `Chart` use `--border` in place of `--input`. They look the same unless your theme gives the two different values.
- `Funnel`, `Pyramid`, `TreeMap` and `Sunburst`: labels have an outline in the page color, so they read on every shade and outside a narrow shape.
- `Canvas`: nodes, zoom controls and the attribution follow the theme, dark mode included. A `style` on a node still wins.
- `Message`: the user's bubble has a light tint of the primary color. It was almost the same as the page.
