#!/usr/bin/env bash
#
# End-to-end smoke test for the HTML + Tailwind install path.
#
# Scaffolds a throwaway vanilla Vite app, runs the real `hex` binary against
# it, builds it with Vite, then opens the built page in Chromium and WebKit:
# axe must find no violations, open or closed, and the interactive items must
# work with the keyboard and the pointer. Catches what the unit tests cannot: classes Tailwind never
# generated, a script the browser refuses to load, popover and dialog
# behavior in a real engine.
#
# Local gate only (it installs from npm and launches a browser).
#
#   ./scripts/smoke-html.sh [workdir]
#
# Exits non-zero on the first failure. Leaves the workdir in place when
# HEX_SMOKE_KEEP=1, for inspecting a failure.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HEX_CLI="$REPO_ROOT/packages/cli/dist/index.js"

# Only ever delete a directory this script created (see smoke-native.sh).
if [ -n "${1:-}" ]; then
	if [ -e "$1" ]; then
		printf '\033[31mFAIL: %s already exists. Pass a path that does not exist, or omit the argument.\033[0m\n' "$1" >&2
		exit 1
	fi
	mkdir -p "$1"
	WORKDIR="$(cd "$1" && pwd)"
else
	WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/hex-html-smoke.XXXXXX")"
fi
WORKDIR_IS_OURS=1
APP_DIR="$WORKDIR/app"

# card, badge and code-block are generated from the React examples; the rest
# are the hand-ported interactive items.
COMPONENTS=(card badge code-block button checkbox switch select accordion popover dialog tabs dropdown-menu tooltip)

step() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
fail() { printf '\033[31mFAIL: %s\033[0m\n' "$1" >&2; exit 1; }

cleanup() {
	if [ "${WORKDIR_IS_OURS:-0}" != "1" ]; then return; fi
	if [ "${HEX_SMOKE_KEEP:-0}" = "1" ]; then
		printf '\nWorkdir kept at %s\n' "$WORKDIR"
	else
		rm -rf "$WORKDIR"
	fi
}
trap cleanup EXIT

[ -f "$HEX_CLI" ] || fail "CLI not built. Run: pnpm --filter @hex-core/cli build"

step "Scaffolding a vanilla Vite app in $APP_DIR"
# A relative name, run from the workdir: create-vite treats its argument as
# the project name, and an absolute path does not survive that.
(cd "$WORKDIR" && npx --yes create-vite@latest app --template vanilla --no-interactive >/dev/null 2>&1) \
	|| fail "create-vite failed"
[ -f "$APP_DIR/index.html" ] || fail "create-vite did not scaffold $APP_DIR"
cd "$APP_DIR"
npm install --silent >/dev/null 2>&1 || fail "npm install failed"

step "hex init (expects HTML autodetection)"
INIT_OUT="$(node "$HEX_CLI" init 2>&1)" || { echo "$INIT_OUT"; fail "hex init failed"; }
echo "$INIT_OUT"
grep -q '"platform": "html"' hex.config.json || fail "hex.config.json is not marked html"
grep -q '@import "tailwindcss"' hex.css || fail "hex.css does not import tailwindcss"
grep -q "@tailwindcss/vite" vite.config.js || fail "vite.config.js does not load the Tailwind plugin"

step "hex add ${COMPONENTS[*]} (expects html-* resolution)"
ADD_OUT="$(node "$HEX_CLI" add "${COMPONENTS[@]}" 2>&1)" || { echo "$ADD_OUT"; fail "hex add failed"; }
echo "$ADD_OUT"
grep -q "HTML project" <<<"$ADD_OUT" || fail "hex add did not resolve to the HTML catalog"
for slug in "${COMPONENTS[@]}"; do
	[ -f "components/hex/$slug.html" ] || fail "components/hex/$slug.html was not written"
done
if grep -rqiE 'react|@radix-ui|className=|import ' components/hex/; then
	grep -rniE 'react|@radix-ui|className=|import ' components/hex/ | head -5
	fail "React reached the HTML project"
fi

step "hex add app-settings (needs a Radix switch, so it must be refused)"
if node "$HEX_CLI" add app-settings >/dev/null 2>&1; then
	fail "hex add installed app-settings, whose controls do nothing without React"
fi

step "Building a page from the installed markup"
{
	printf '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n'
	printf '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n'
	printf '<title>Hex HTML smoke</title>\n<link rel="stylesheet" href="/hex.css" />\n</head>\n'
	printf '<body class="bg-background text-foreground">\n<main class="mx-auto grid max-w-3xl gap-8 p-8">\n<h1 class="text-2xl font-semibold">Hex HTML smoke</h1>\n'
	for slug in "${COMPONENTS[@]}"; do
		printf '<section aria-labelledby="smoke-%s" class="flex flex-col items-start gap-4">\n<h2 id="smoke-%s" class="text-lg font-semibold">%s</h2>\n' "$slug" "$slug" "$slug"
		cat "components/hex/$slug.html"
		printf '</section>\n'
	done
	printf '</main>\n'
	for script in components/hex/*.js; do
		printf '<script type="module" src="/%s"></script>\n' "$script"
	done
	printf '</body>\n</html>\n'
} > index.html

npx vite build >/dev/null 2>&1 || fail "vite build failed"
CSS="$(cat dist/assets/*.css)"
for needle in "--primary" ".bg-primary" "inset-ring" ".open\\:grid" "peer-checked"; do
	grep -qF -- "$needle" <<<"$CSS" || fail "the built CSS has no $needle — Tailwind did not see the installed classes"
done
ls dist/assets/*.js >/dev/null 2>&1 || fail "vite build bundled none of the behavior scripts"

step "Checking the built page in Chromium and WebKit (axe + keyboard + pointer)"
node "$REPO_ROOT/scripts/smoke-html-check.mjs" "$APP_DIR/dist" || fail "the browser check failed"

printf '\n\033[32mHTML smoke test passed.\033[0m\n'
printf 'Installed %s, built them with Vite, and checked them in Chromium and WebKit.\n' "${COMPONENTS[*]}"
