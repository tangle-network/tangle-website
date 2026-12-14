#!/usr/bin/env bash
# Proof only (never merged): deploy.yml's checks on this checkout. pnpm verify, then the example editor check
# against astro preview, with Playwright's browsers installed on the gate host in place of the Playwright image.
set -euo pipefail
export TANGLE_BUILD_REVISION=$(git rev-parse HEAD)
pnpm verify
(cd scripts/examples-typecheck && npx playwright install chromium webkit)
PORT=$((4300 + RANDOM % 600))
./node_modules/.bin/astro preview --host 127.0.0.1 --port "$PORT" > preview.log 2>&1 &
PREVIEW=$!
trap 'kill "$PREVIEW" 2>/dev/null || true' EXIT
EDITOR_EVIDENCE_DIR="$PWD/editor-evidence" node scripts/example-editor.test.mjs "http://127.0.0.1:$PORT"
echo RELEASE_CHECKS_OK
