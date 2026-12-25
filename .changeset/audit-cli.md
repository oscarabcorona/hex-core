---
"@hex-core/cli": minor
"@hex-core/payload": minor
"@hex-core/mcp": minor
---

- `hex theme apply` keeps your own variables and the dark theme. It could delete both.
- `hex add` installs the type packages that chart items need, finds the package manager of a monorepo, works when tsconfig `extends` is a list, and exits after the prompt for large packages.
- `hex add` and `hex migrate` write class names that Tailwind 3 knows in Tailwind 3 projects, so focus styles look right there.
- Automatic installs work on Windows.
- `hex init` writes a stylesheet that Vite projects load, and Tailwind v3 projects keep their existing config file. It finds `styles/globals.css` in Pages Router projects.
- `hex add --overwrite` replaces only the components you name. It used to replace your edited `lib/utils.ts` and every dependency too. To refresh a dependency, name it. To refresh a file in `lib/`, delete it first.
- `hex migrate` can be run in steps, and no longer deletes a file that is still in use. It keeps your edits in a `sonner.tsx` that is already converted.
- `hex migrate` leaves a file as it is when its backup fails.
- Commands exit with 1 when an install fails, when `hex.config.json` is broken, or when a path leaves the project.
- The Claude Code setup now writes `.mcp.json`. The old file was not read for MCP servers.
- `scaffold_project` returns code that compiles, and lists the names it does not know in `skipped`. Class names match the Tailwind 3 stylesheet it returns.
- `hex add` warns when a project has a `react-resizable-panels` or `input-otp` that is too old.
- `map_application` and `scaffold_poc` refuse a brief over 20,000 characters.
- `buildPocFiles` throws when every item in the map is React Native, since it builds a Next.js app.
- HTML items: Tabs follows right-to-left pages and leaves browser shortcuts such as Alt+Left alone. Dialog stays open when a drag that starts inside it ends on the backdrop. Popover and dropdown menus scroll when they are too tall, and form fields use 16px text on phones.
- `hex poc` no longer has a role gate for settings frames, which never ran. Frames look the same for every role until they read `can`.
