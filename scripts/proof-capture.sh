#!/usr/bin/env bash
# Proof only (never on a branch): run the deploy's pre-deploy checks, then capture /benchmarks before and after inside the
# deploy's own Playwright image, served from this build with astro preview.
set -euo pipefail
pnpm verify
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo" -w /repo \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    set -eu
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/tmp/preview.log 2>&1 &
    preview_pid=$!
    trap "kill $preview_pid 2>/dev/null || true" EXIT
    for i in $(seq 1 60); do node -e "fetch(\"http://127.0.0.1:4321/\").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" && break; sleep 1; done
    node scripts/proof-capture.mjs
  '
