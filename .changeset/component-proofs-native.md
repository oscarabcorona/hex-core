---
"@hex-core/native": patch
---

- `Select`: `disabled` on the root turns the trigger off. It was announced as disabled but still opened.
- `Message` documents `accessible`, and the `Markdown` examples set it to `false`. Without it, VoiceOver users could not reach a link in a reply.
