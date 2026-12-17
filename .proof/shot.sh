#!/usr/bin/env bash
# Proof (off-branch, never merged): build /benchmarks/ at #872's head (before) and at this change (after), and
# screenshot its headline and method note at 1440 and 390 px.
set -u
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
BEFORE=2aff28aa4f
out="$repo/.proof/out"
mkdir -p "$out"
cd "$repo"
echo "== node $(node --version), pnpm $(pnpm --version 2>/dev/null)"
pnpm install --frozen-lockfile --reporter=silent 2>&1 | tail -3
# Playwright beside the repo, so the site's own lockfile is untouched.
pw=$(mktemp -d)
(cd "$pw" && npm init -y >/dev/null && npm i --no-audit --no-fund --silent playwright@1.49.1 2>&1 | tail -2 &&
  npx playwright install chromium ffmpeg 2>&1 | tail -2)
# Playwright records video with its own ffmpeg build under PLAYWRIGHT_BROWSERS_PATH, which the gate points at its
# TMPDIR; when the install left none there, the image's ffmpeg stands in.
echo "== browsers ${PLAYWRIGHT_BROWSERS_PATH:-unset}; ffmpeg $(command -v ffmpeg || echo none)"
if [ -n "${PLAYWRIGHT_BROWSERS_PATH:-}" ]; then
  want="$PLAYWRIGHT_BROWSERS_PATH/ffmpeg-1010/ffmpeg-linux"
  if [ ! -x "$want" ] && command -v ffmpeg >/dev/null; then
    mkdir -p "$(dirname "$want")" && ln -sf "$(command -v ffmpeg)" "$want" && echo "== linked the image's ffmpeg"
  fi
  ls -la "$PLAYWRIGHT_BROWSERS_PATH" 2>&1 | tail -5
fi
shoot() {
  local label=$1
  pnpm build >"$out/build-$label.log" 2>&1 || { echo "== build $label failed"; tail -20 "$out/build-$label.log"; return 1; }
  pnpm preview --port 4321 >"$out/preview-$label.log" 2>&1 &
  local pid=$!
  for _ in $(seq 1 30); do curl -fsS -o /dev/null http://localhost:4321/benchmarks/ && break; sleep 1; done
  PW_DIR="$pw" CHROMIUM="$(command -v chromium || command -v chromium-browser || true)" node "$here/shot.mjs" "$label" "$out" ||
    echo "== screenshot $label failed"
  kill "$pid" 2>/dev/null; pkill -f 'astro preview' 2>/dev/null; sleep 1
}
shoot after
git checkout -q "$BEFORE" -- src scripts
shoot before
git checkout -q HEAD -- src scripts
ls -la "$out"/*.png 2>/dev/null
# The images travel back in the log as base64, one line per file.
for f in "$out"/*.png "$out"/*.txt "$out"/*.webm; do [ -f "$f" ] && echo "FILE $(basename "$f") $(base64 -w0 "$f")"; done
echo "RESULT: done"
