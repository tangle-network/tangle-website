#!/usr/bin/env bash
# Proof only (never merged): on the served site, the nav's computed style in Chromium and WebKit, then the scroll
# frame probe on the given pages, in deploy.yml's Playwright image.
# Usage: bash scripts/served-check.sh <url> [url...]
set -uo pipefail
(cd scripts/examples-typecheck && npm ci --no-audit --no-fund --silent) || { echo PLAYWRIGHT_INSTALL_FAILED; exit 1; }
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo" -w /repo \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    node scripts/nav-computed.mjs "$@" && node scripts/fps-probe.mjs "$@"
  ' check "$@" && echo SERVED_CHECK_OK
