---
"@hex-core/tokens": minor
---

The `input` color of the light themes (default, ember and midnight) is darker, at least 3:1 against the page and the card, so that an empty field can be seen. The dark themes and the brand presets are unchanged. An app that already has a theme keeps its colors. To get this one, first update the components you have (`hex add button input … --overwrite`), then change `--input` in your CSS, for the default theme to `222 8% 56%`. In the other order, outline buttons get the dark line too and fields get lighter on hover.

The semantic token `button.outline.border` now points at `border`.
