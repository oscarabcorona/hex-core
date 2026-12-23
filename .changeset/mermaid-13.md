---
"@hex-core/components": minor
"@hex-core/cli": patch
---

Support Mermaid 13 in `Diagram`. The peer range adds `^13.0.0`, and `hex add diagram` now installs Mermaid 13. On v13 the component keeps the v12 look: `default` and `dark` map to Mermaid's `classic` and `classic-dark` themes, with v12's font and curved edges. Mermaid 11 and 12 render as before.

`Diagram` takes a new `label` prop, and its SVG always has an accessible name: the source's `accTitle`, else `label`, else the diagram type.
