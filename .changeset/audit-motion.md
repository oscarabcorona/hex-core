---
"@hex-core/motion": minor
---

- `Presence` and `PageTransition` render their content on the server.
- Timeline clips start at their scene's time, resume where they stopped and loop without restarting every frame.
- Hovering or pressing an element that faded in no longer hides it, and those states end when the press is cancelled.
- A re-render during an exit no longer leaves the old content on screen.
- Removing an element mid-animation no longer throws.
- `CountUp` formats numbers as en-US by default, on the server and in the browser. Pass `format` for another locale.
- `Marquee` pauses while something in it has focus, and scrolls on when the focused item is removed.
- Changing `animate`, or using a gesture, on an element with `iterations: Infinity` replaces the running loop, so loops no longer pile up.
