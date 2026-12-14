#!/usr/bin/env bash
# Proof only (never merged): deploy.yml's checks and the editor check 3 times (ship-proof.sh), then the nav rule as
# the build emits it, and the nav's computed backdrop-filter in Chromium and WebKit on the served page and this build.
set -uo pipefail
bash scripts/ship-proof.sh 3 || exit 1
echo "--- built nav rules"
grep -h -o '\.site-nav-shell \.mk-nav{[^}]*}' dist/client/_astro/*.css | sort -u
grep -h -o '\.site-nav-shell \.mk-nav{[^}]*}' dist/client/_astro/*.css | grep -q '[;{]backdrop-filter:none' && echo NAV_RULE_OK || { echo NAV_RULE_MISSING_UNPREFIXED; exit 1; }
echo "--- computed nav style"
version=$(node -p 'require("./scripts/examples-typecheck/package.json").dependencies.playwright')
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/repo" -w /repo \
  "mcr.microsoft.com/playwright:v${version}-noble" bash -c '
    ./node_modules/.bin/astro preview --host 127.0.0.1 --port 4321 >/tmp/preview.log 2>&1 &
    for i in $(seq 1 90); do node -e "fetch(\"http://127.0.0.1:4321/\").then(() => process.exit(0), () => process.exit(1))" && break; sleep 1; done
    node scripts/nav-computed.mjs https://tangle.tools/pricing/ http://127.0.0.1:4321/pricing/
  '
