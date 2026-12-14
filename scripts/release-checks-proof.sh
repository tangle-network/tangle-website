#!/usr/bin/env bash
# Proof only (never merged): deploy.yml's checks on this checkout as the workflow runs them: pnpm verify, then the
# example editor check inside the Playwright image against astro preview. The container runs as the caller's uid so
# the checkout keeps no root-owned files.
set -euo pipefail
export TANGLE_BUILD_REVISION=$(git rev-parse HEAD)
pnpm verify
mkdir -p editor-evidence
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/repo" -v "$PWD/editor-evidence:/out" -w /repo \
  -e EDITOR_EVIDENCE_DIR=/out -e TANGLE_BUILD_REVISION \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    set -eu
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/out/preview.log 2>&1 &
    preview_pid=$!
    trap "kill $preview_pid 2>/dev/null || true" EXIT
    node scripts/example-editor.test.mjs
  '
echo RELEASE_CHECKS_OK
