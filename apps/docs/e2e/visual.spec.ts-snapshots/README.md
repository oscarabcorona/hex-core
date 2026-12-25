# Visual regression baselines

These PNGs are what [`../visual.spec.ts`](../visual.spec.ts) compares with: one
per component and theme (`light`, `dark`), drawn on macOS. Another platform draws
text differently, so the suite passes only on a Mac. Run it with `pnpm regression`
before a release. The CI of a pull request does not run it.

## When to refresh

Whenever a change is meant to alter how a component looks: a token, CSS, a demo or
an upgrade. A new version of Playwright or macOS can also need it.

```bash
pnpm build                                 # the pictures are taken of the built docs
pnpm --filter docs test:visual:update
```

Set `PLAYWRIGHT_PORT` if port 3000 is in use. The command retakes every picture, so
some change by a rounding error that nobody can see. Look at the diff and commit only
the pictures you meant to change.

## What counts as a difference

Any pixel whose color moves by more than about 5 of 255 levels of grey. Playwright
leaves out pixels that it takes for smoothed edges, and that includes most of a faint
one-pixel line. Cover such a line with a test of its classes, like
`packages/components/src/_shared/one-edge.test.tsx`.

## When the comparison fails

Open `apps/docs/playwright-report/index.html` to see the difference. If it was meant,
refresh. If not, fix the regression.
