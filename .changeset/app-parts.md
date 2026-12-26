---
"@hex-core/components": minor
"@hex-core/cli": minor
"@hex-core/payload": minor
"@hex-core/mcp": minor
---

Five components and two hooks for apps that people use every day.

- `BottomNav`: the main sections of an app at the bottom of a phone screen, with badges and room for one main action. It hides from the width you choose.
- `DateStrip`: a row of days to swipe or step through. A closed day can say why it is closed.
- `SlotPicker`: free, nearly full and taken times for one day. If someone else takes the chosen time, it says so and keeps your value.
- `NoticeBar`: a message across the page that stays until its cause is gone.
- `SignaturePad`: draw a signature or type a name. Pass `signedFor`, and a signature stops counting when the text it was given for changes.
- `usePersistentState`: state kept in the browser that says when it could not be kept.
- `useUndo`: undo where each step takes back only its own change, and says why when it can't.
