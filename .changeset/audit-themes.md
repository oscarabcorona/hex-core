---
"@hex-core/tokens": minor
"@hex-core/themes": minor
---

- 21 brand presets had their light and dark colors swapped. They now match the mode.
- Primary, focus ring and destructive colors were adjusted in many presets so they stand out from the page. Presets you already use can look different after you regenerate the CSS.
- `extendTheme` keeps the palette. Extending `midnight`, `ember` or `default` used to produce undefined variables.
- Colors outside sRGB are converted, and colors with transparency are refused instead of written wrong.
- Borders and input outlines stand out from the page in 30 presets. In some, such as `bmw-m`, `wired` and `supabase`, they had the color of the page.
- The destructive color of `airtable` and `bmw-m` is red. It was the same as the primary color.
