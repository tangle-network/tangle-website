#!/usr/bin/env bash
# Proof only (never merged): run scripts/fps-probe.mjs in deploy.yml's Playwright image against the given URLs.
# With "local" as the first argument it builds this commit and adds its astro preview of the same paths.
# Usage: bash scripts/fps-probe.sh [local] <url> [url...]
set -uo pipefail
LOCAL=0
if [ "${1:-}" = local ]; then LOCAL=1; shift; fi
URLS=("$@")
# A CSS test rides in the proof commit as scripts/probe.css (the gate passes no environment).
[ -f scripts/probe.css ] && export PROBE_CSS="$(cat scripts/probe.css)" && export PROBE_AB=1
# Playwright lives in the examples' own package, which only check:examples installs.
(cd scripts/examples-typecheck && npm ci --no-audit --no-fund --silent) || { echo PLAYWRIGHT_INSTALL_FAILED; exit 1; }
if [ "$LOCAL" = 1 ]; then
  export TANGLE_BUILD_REVISION=$(git rev-parse HEAD)
  pnpm build > build.log 2>&1 || { tail -40 build.log; echo BUILD_FAILED; exit 1; }
  for u in "$@"; do URLS+=("http://127.0.0.1:4321/${u#https://*/}"); done
fi
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo" -w /repo -e LOCAL="$LOCAL" -e PROBE_CSS -e PROBE_AB -e PROBE_SHOTS="$LOCAL" \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    if [ "$LOCAL" = 1 ]; then
      ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/tmp/preview.log 2>&1 &
      for i in $(seq 1 90); do node -e "fetch(\"http://127.0.0.1:4321/\").then(() => process.exit(0), () => process.exit(1))" && break; sleep 1; done
    fi
    node scripts/fps-probe.mjs "$@"
  ' probe "${URLS[@]}" && echo FPS_PROBE_OK
