---
"@hex-core/cli": patch
"@hex-core/components": patch
"@hex-core/mcp": patch
"@hex-core/native": patch
---

Update dependencies to their latest releases. Native moves to React Native 0.88 and React 19.3 (Expo SDK 58), and its `AnimatedView` now has an explicit type, so its declaration no longer depends on React Native's private DOM types.
