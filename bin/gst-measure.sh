#!/usr/bin/env bash
set -u
D=$(mktemp -d); export PLAYWRIGHT_BROWSERS_PATH=$D/pw
cd "$D" && npm init -y >/dev/null 2>&1 && npm i playwright-core >/dev/null 2>&1; npx playwright-core install chromium >&2 2>&1 | tail -n 3 >&2
C=$(ls -d $D/pw/chromium-*/chrome-linux*/chrome 2>/dev/null | head -n 1); echo "chrome=$C" >&2
printf '#!/bin/sh\nexec %s --no-sandbox --disable-gpu --disable-dev-shm-usage "$@"\n' "$C" > $D/c.sh; chmod +x $D/c.sh
"$C" --version >&2
mkdir -p $D/out; cd - >/dev/null
CHROME=$D/c.sh SHOTS=0 node bin/measure.mjs $D/out "$@" >&2
echo "METRICS_BEGIN"; cat $D/out/metrics.json; echo; echo "METRICS_END"
