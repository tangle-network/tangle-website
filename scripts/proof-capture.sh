#!/usr/bin/env bash
# Proof only (never on a branch): capture /benchmarks' pass-rate figure before #817 (its last production deployment,
# b4faee11, still served at its own Pages URL) and after (tangle.tools), inside the deploy's own Playwright image.
set -euo pipefail
# The deploy gets Playwright from this package's npm ci (pnpm verify -> check:examples); the image carries browsers only.
(cd scripts/examples-typecheck && npm ci --no-audit --no-fund --silent)
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo" -w /repo \
  "mcr.microsoft.com/playwright:v${version}-noble" node scripts/proof-capture.mjs
