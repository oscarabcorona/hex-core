---
"@hex-core/native": patch
---

- `BottomSheet` slides up on every open. It used to slide once, when the screen loaded.
- `Text` keeps the size of headings and other sized variants inside `Button`, `Card` and other containers that set a text size. Titles there can look bigger than before.
- `Markdown` opens only `http`, `https`, `mailto` and `tel` links. Other links are shown as plain text.
- Bold, italic, struck and linked words in `Markdown` take the size and color of the text around them.
- Adding `native-composer` also adds the `Text` component it needs.
- The schemas mark `value`, `checked` and their change handlers as required on `Checkbox`, `Switch`, `RadioGroup` and `Tabs`, and say which part takes `portalHost`.
