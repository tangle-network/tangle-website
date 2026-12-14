#!/usr/bin/env bash
# Proof only (never merged): deploy.yml's checks on this commit, then its example editor check 20 times in all on
# the same build, in deploy.yml's Playwright image against astro preview. Exits 0 only when pnpm verify passes and
# the editor check passes 20 of 20.
set -uo pipefail
export RUNS=${1:-20}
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
      if node scripts/example-editor.test.mjs > /out/run-$i.log 2>&1; then
        pass=$((pass + 1)); echo "run $i ok"
      else
        echo "run $i FAILED"; tail -c 700 /out/run-$i.log; echo
        # Each run overwrites results.json; print the failing cases page errors and failed requests from it.
        node -e "
          const r = require(\"/out/results.json\");
          for (const f of r.failures) {
            const c = r.cases.find((x) => x.name === f.case) || {};
            console.log(JSON.stringify({ case: f.case, message: f.message,
              errors: (c.errorDetails || []).map((e) => ({ message: String(e.message).slice(0, 400), stack: String(e.stack || \"\").slice(0, 600) })),
              requestFailures: (c.requestFailures || []).slice(0, 8) }));
          }"
      fi
      cp /out/results.json /out/results-$i.json 2>/dev/null || true
    done
    tail -c 400 /out/run-1.log; echo
    echo "editor check passed $pass of $RUNS"
    [ "$pass" -eq "$RUNS" ]
  ' && echo SHIP_PROOF_OK
