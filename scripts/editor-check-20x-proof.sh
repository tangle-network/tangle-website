#!/usr/bin/env bash
# Proof only (never merged): deploy.yml's example editor check, in its Playwright image against astro preview,
# run 20 times on one build of this commit. Prints each run's result and the count; exits 0 only on 20 of 20.
set -uo pipefail
export TANGLE_BUILD_REVISION=$(git rev-parse HEAD)
pnpm build > build.log 2>&1 || { tail -20 build.log; exit 1; }
pnpm check:examples > examples.log 2>&1 || { tail -20 examples.log; exit 1; }
mkdir -p editor-evidence
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$PWD:/repo" -v "$PWD/editor-evidence:/out" -w /repo \
  -e EDITOR_EVIDENCE_DIR=/out -e TANGLE_BUILD_REVISION \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/out/preview.log 2>&1 &
    preview_pid=$!
    trap "kill $preview_pid 2>/dev/null || true" EXIT
    pass=0
    for i in $(seq 1 20); do
      if node scripts/example-editor.test.mjs > /out/run-$i.log 2>&1; then
        pass=$((pass + 1)); echo "run $i ok"
      else
        echo "run $i FAILED"; tail -c 700 /out/run-$i.log; echo
      fi
    done
    echo "editor check passed $pass of 20"
    [ "$pass" -eq 20 ]
  '
