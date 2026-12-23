---
"@hex-core/cli": patch
---

Show each token's real color in the `hex theme init -i` and `hex theme edit -i` swatches. Every swatch used to render black, because the color was never converted to RGB for the terminal.
