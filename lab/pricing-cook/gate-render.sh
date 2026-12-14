#!/usr/bin/env bash
# gate command: find a browser, install playwright-core to a temp prefix, render the round.
set -u
R=${1:-round1}
echo "TOOLS: $(command -v chromium chromium-browser google-chrome google-chrome-stable node npm 2>&1 | tr '\n' ' ')"
P=$(mktemp -d); cd "$P" && npm i --silent --no-audit --no-fund playwright-core@1.49.1 >/dev/null 2>&1; echo "npm exit $?"
EXE=$(command -v chromium chromium-browser google-chrome google-chrome-stable | head -1)
[ -z "$EXE" ] && EXE=$(ls ~/.cache/ms-playwright/chromium-*/chrome-linux/chrome 2>/dev/null | head -1)
echo "EXE=$EXE"
cp -r "$OLDPWD/lab/pricing-cook/." "$P/" 2>/dev/null || cp -r "$OLDPWD"/lab/pricing-cook/* "$P/"
node "$P/render.mjs" "$P/$R.html" "$EXE"
