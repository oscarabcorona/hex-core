---
"@hex-core/components": minor
"@hex-core/cli": patch
"@hex-core/payload": patch
"@hex-core/mcp": patch
---

- Fields, checkboxes, radios and an unchecked `Switch` follow the darker `--input` color. Their border gets darker on hover and focus; it used to get lighter.
- Outline `Button` and `Toggle`, `AlertDialogCancel`, `Stepper`, `Timeline`, `Plan`, `SkipNav`, `QRCode` and the empty `Chart` use `--border` in place of `--input`. They look the same unless your theme gives the two different values.
- `Funnel`, `Pyramid`, `TreeMap` and `Sunburst`: labels have an outline in the page color, so they read on every shade and outside a narrow shape.
- `Canvas`: nodes, zoom controls and the attribution follow the theme, dark mode included. A `style` on a node still wins, and a node with its own `background` keeps dark text unless you set `color`. **If you style nodes with a class,** write it as `.react-flow__node.my-node`: one class alone no longer wins.
- `Message`: the user's bubble has a light tint and a thin edge in the primary color, and links in it have the color of the text. The bubble was almost the same as the page.
- `Input` and `Textarea`: `aria-invalid` turns the border red, also on hover and focus. A `border-destructive` class is no longer needed.
- The `html-*` items have the same changes.
