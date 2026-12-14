#!/usr/bin/env bash
# Proof only (never merged): the release path's checks on this commit, as .github/workflows/deploy.yml runs them:
# pnpm verify, then the example editor check in deploy.yml's Playwright image against astro preview, RUNS times.
# Exits 0 only when pnpm verify passes and the editor check passes every run.
set -uo pipefail
export RUNS=${1:-3}
export TANGLE_BUILD_REVISION=$(git rev-parse HEAD)
pnpm verify || { echo "VERIFY_FAILED"; exit 1; }
echo VERIFY_OK
mkdir -p editor-evidence
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/repo" -v "$PWD/editor-evidence:/out" -w /repo \
  -e EDITOR_EVIDENCE_DIR=/out -e TANGLE_BUILD_REVISION -e RUNS \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/out/preview.log 2>&1 &
    preview_pid=$!
    trap "kill $preview_pid 2>/dev/null || true" EXIT
    pass=0
    for i in $(seq 1 $RUNS); do
      if node scripts/example-editor.test.mjs > /out/run-$i.log 2>&1; then pass=$((pass + 1)); echo "editor run $i ok"
      else echo "editor run $i FAILED"; tail -c 1500 /out/run-$i.log; echo; fi
    done
    echo "editor check passed $pass of $RUNS"
    [ "$pass" -eq "$RUNS" ]
  ' && echo GATE_RELEASE_OK
